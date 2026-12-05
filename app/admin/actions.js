"use server";

import { Buffer } from "node:buffer";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { env } from "node:process";
import { URLSearchParams } from "node:url";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authenticate, clearAdminSession, isAdmin } from "../lib/admin-auth";
import { changeCatalog, readCatalog } from "../lib/catalog-store";
import { categoryTrail } from "../lib/catalog-view";
import { uploadCatalogImage } from "../lib/catalog-upload";
import { cloudinaryImageKey, cloudinaryVideoKey, destroyCloudinaryMedia } from "../lib/cloudinary-delete.mjs";
import { cloudinaryAssetUrl } from "../lib/cloudinary-loader";
import { processProjectPhotos } from "../lib/home-projects";
import { normalizeProductText } from "../lib/catalog";
import { productTitle } from "../lib/catalog-seo";
import { partnerBrands } from "../lib/partner-brands";
import { blogPosts, orderedBlogPosts } from "../lib/blog";
import { serviceSummaryLimit } from "../lib/blog-content";
import { services } from "../lib/services";
import { galleryCategories, galleryPhotos } from "../lib/gallery";
import { galleryVideoRecords } from "../lib/gallery-videos";
import { uploadGalleryVideo } from "../lib/gallery-video-upload";
import { homeContent, homeFields, homeSlideIds } from "../lib/home-content";

class InputError extends Error {}

function value(form, key, limit, required = false) {
  const raw = form.get(key);
  const text = typeof raw === "string" ? raw.trim() : "";
  if (text.length > limit || (required && !text)) throw new InputError("Zorunlu alanları ve karakter sınırlarını kontrol edin.");
  return text;
}

function slugify(input) {
  const slug = input.toLocaleLowerCase("tr").replaceAll("ı", "i").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120).replace(/-$/, "");
  if (!slug) throw new InputError("Bağlantı adresi için harf veya rakam girin.");
  return slug;
}

function uniqueSlug(items, slug, id) {
  if (items.some((item) => item.slug === slug && item.id !== id)) {
    throw new InputError("Bu ada veya bağlantıya sahip bir kayıt zaten var. Farklı bir ad kullanın.");
  }
}

function nextProductSlug(products, product) {
  const base = slugify(productTitle(product));
  const used = new Set(products.map(({ slug }) => slug));
  let candidate = base;
  for (let index = 2; used.has(candidate); index++) {
    const suffix = `-${index}`;
    candidate = base.slice(0, 120 - suffix.length).replace(/-$/, "") + suffix;
  }
  return candidate;
}

function parseSpecs(text) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const separator = line.indexOf(":");
    const label = line.slice(0, separator).trim();
    const detail = line.slice(separator + 1).trim();
    return separator > 0 && label.length <= 80 && detail ? { label, value: detail } : { label: "", value: line };
  });
}

function find(items, id) {
  const item = items.find((entry) => entry.id === id);
  if (!item) throw new InputError("Kayıt bulunamadı. Listeyi yenileyin.");
  return item;
}

async function adminOnly() {
  if (!(await isAdmin())) redirect("/admin/giris");
}

function editorUrl(view, id, status) {
  const params = new URLSearchParams({ gorunum: view, durum: status });
  if (id) params.set("id", id);
  return `/admin?${params}`;
}

const sharedMedia = [
  "/assets/cl-hero.webp", "/assets/cl-logo.png", "/assets/cl-logo-transparent.png", "/galeri/firmayeri.jpg",
  ...services.flatMap(({ photo, companionPhoto }) => [photo, companionPhoto]),
  ...processProjectPhotos.map(({ src }) => src),
];

function imageMediaKey(src) {
  return typeof src === "string" ? cloudinaryImageKey(src.startsWith("/") ? cloudinaryAssetUrl(src) : src) : null;
}

function catalogMediaIds(catalog) {
  const { about, slides } = homeContent(catalog);
  const urls = [
    ...sharedMedia,
    ...catalog.products.flatMap(({ images }) => (images ?? []).map(({ url }) => url)),
    ...partnerBrands(catalog).map(({ image }) => image?.url),
    ...blogPosts(catalog).map(({ cover }) => cover?.src),
    ...galleryPhotos(catalog).map(({ src }) => src),
    about.image,
    ...slides.map(({ image }) => image),
  ];
  return new Set([...urls.map(imageMediaKey), ...galleryVideoRecords(catalog).map(cloudinaryVideoKey)].filter(Boolean));
}

function queueUnusedMedia(catalog, candidates) {
  const referenced = catalogMediaIds(catalog);
  const queue = new Set(catalog.pendingMediaDeletes ?? []);
  for (const key of candidates) {
    if (key && !referenced.has(key)) queue.add(key);
  }
  if (queue.size || catalog.pendingMediaDeletes) catalog.pendingMediaDeletes = [...queue];
  return queue.size;
}

async function cleanPendingMedia() {
  let remaining = 0;
  await changeCatalog(async (catalog) => {
    const used = catalogMediaIds(catalog);
    const pending = (catalog.pendingMediaDeletes ?? []).filter((id) => !used.has(id));
    const batch = pending.slice(0, 12);
    const deleted = await Promise.all(batch.map(destroyCloudinaryMedia));
    catalog.pendingMediaDeletes = [...pending.slice(batch.length), ...batch.filter((id, index) => !deleted[index])];
    remaining = catalog.pendingMediaDeletes.length;
  });
  return remaining;
}

async function discardUnusedMedia(key) {
  if (!key) return 0;
  return changeCatalog((catalog) => queueUnusedMedia(catalog, [key])).then(cleanPendingMedia).catch(() => 1);
}

const mediaPendingMessage = "Değişiklik kaydedildi. Cloudinary temizliği sırada. Panelden tekrar deneyebilirsiniz.";

async function mutate(view, id, change, afterId = id, returnResult = false) {
  const trackMedia = ["urunler", "markalar", "blog", "galeri", "anasayfa"].includes(view);
  let pending = 0;
  try {
    await changeCatalog((catalog) => {
      const before = trackMedia ? catalogMediaIds(catalog) : null;
      change(catalog);
      if (!before) return;
      pending = queueUnusedMedia(catalog, before);
    });
  } catch (error) {
    return writeError(error, view, id, returnResult);
  }
  if (pending) pending = await cleanPendingMedia().catch(() => pending);
  revalidatePath("/admin");
  if (view !== "anasayfa") revalidatePath("/urunler", "layout");
  if (view === "blog") revalidatePath("/blog", "layout");
  if (view === "galeri") revalidatePath("/galeri");
  revalidatePath("/");
  if (view !== "anasayfa") revalidatePath("/sitemap.xml");
  const next = editorUrl(view, afterId, pending ? mediaPendingMessage : "saved");
  if (returnResult) return { next };
  redirect(next);
}

export async function retryCatalogMediaCleanup(form) {
  await adminOnly();
  const requested = form.get("view");
  const videoMode = form.get("kategori") === "videolar" && requested === "galeri";
  const view = ["blog", "markalar", "galeri", "anasayfa"].includes(requested) ? requested : "urunler";
  const remaining = await cleanPendingMedia().catch(() => 1);
  revalidatePath("/admin");
  const status = remaining ? "Cloudinary temizliği henüz tamamlanmadı." : "Cloudinary temizliği tamamlandı.";
  redirect(videoMode ? galleryVideoEditorUrl(status) : editorUrl(view, "", status));
}

function writeError(error, view, id, returnResult) {
  const message = error instanceof InputError ? error.message : "Veritabanı işlemi tamamlanamadı.";
  if (returnResult) return { error: message };
  redirect(editorUrl(view, id, message));
}

async function selectedImage(file, alt, options) {
  if (!file?.size) return null;
  try {
    return await uploadCatalogImage(file, alt.slice(0, 160), options);
  } catch (error) {
    throw new InputError(error instanceof TypeError ? "Görsel yüklenemedi. Tekrar deneyin." : error.message);
  }
}

export async function saveHomeSlideOrder(form, keepValuesOnError = false) {
  await adminOnly();
  return mutate("anasayfa", "", (catalog) => {
    const ids = form.getAll("itemId");
    const currentIds = new Set(homeContent(catalog).slides.map(({ id }) => id));
    if (ids.length !== currentIds.size || new Set(ids).size !== ids.length ||
        ids.some((id) => !currentIds.has(id))) {
      throw new InputError("Slayt listesi değişti. Sayfayı yenileyip sırayı tekrar kaydedin.");
    }
    const home = catalog.home ??= {};
    home.slideOrder = ids;
  }, "", keepValuesOnError);
}

export async function deleteHomeSlide(form) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  await mutate("anasayfa", "", (catalog) => {
    if (form.get("confirmation") !== "delete") throw new InputError("Slaytı silmek için işlemi onaylayın.");
    const current = homeContent(catalog).slides;
    if (!current.some((slide) => slide.id === id)) throw new InputError("Slayt bulunamadı. Listeyi yenileyin.");
    if (current.length <= 1) throw new InputError("En az bir carousel slaytı kalmalı.");
    const home = catalog.home ??= {};
    if (home.slides?.[id]) delete home.slides[id];
    home.removedSlideIds = [...new Set([...(home.removedSlideIds ?? []), id])];
    if (Array.isArray(home.slideOrder)) {
      home.slideOrder = home.slideOrder.filter((slideId) => slideId !== id);
    }
  }, "");
}

export async function saveHomeSection(form, keepValuesOnError = false) {
  await adminOnly();
  const section = form.get("section");
  const slideId = form.get("slideId");
  const newSlide = section === "slide" && slideId === null;
  let fields, image;
  try {
    if (!Object.hasOwn(homeFields, section)) {
      throw new InputError("Düzenlenecek bölüm bulunamadı.");
    }
    fields = Object.fromEntries(homeFields[section].map(([key, , limit]) => [key, value(form, key, limit, true)]));
    if (section === "contact" && ([fields.phone, fields.secondPhone].some((phone) =>
        !/^\+?[0-9 ()-]{7,35}$/.test(phone) || !/^\+?\d{7,15}$/.test(phone.replace(/[^+0-9]/g, ""))) ||
        !/^[^\s:@?&#]+@[^\s:@?&#]+\.[^\s:@?&#]+$/.test(fields.email))) {
      throw new InputError("Geçerli bir telefon numarası ve e-posta adresi girin.");
    }
    if (section === "slide" || section === "about") {
      const file = form.get("image");
      if (newSlide && !file?.size) throw new InputError("Yeni slayt için bir görsel seçin.");
      image = await selectedImage(file, fields.alt);
      if (image) fields.image = image.url;
    }
  } catch (error) {
    return writeError(error, "anasayfa", "", keepValuesOnError);
  }

  const result = await mutate("anasayfa", "", (catalog) => {
    if (section === "projects" || section === "products") {
      const ids = form.getAll("itemId");
      const items = section === "projects" ? galleryPhotos(catalog) :
        catalog.products.filter(({ status }) => status === "published");
      const allowed = new Set(items.map(({ id }) => id));
      if (new Set(ids).size !== ids.length || ids.some((id) => !allowed.has(id))) {
        throw new InputError("Seçilen kayıtlardan biri artık yayında değil. Listeyi yenileyin.");
      }
      fields.ids = ids;
    }
    const home = catalog.home ??= {};
    if (section === "slide") {
      const slides = home.slides ??= {};
      if (newSlide) {
        slides[randomUUID()] = fields;
      } else {
        if (!homeSlideIds.includes(slideId) && !Object.hasOwn(slides, slideId)) {
          throw new InputError("Slayt bulunamadı. Listeyi yenileyin.");
        }
        slides[slideId] = { ...slides[slideId], ...fields };
      }
    } else {
      home[section] = { ...home[section], ...fields };
    }
  }, "", true);

  if (section === "contact" && result.next) revalidatePath("/", "layout");
  if (result.error) await discardUnusedMedia(imageMediaKey(image?.url));
  if (keepValuesOnError) return result;
  redirect(result.next ?? editorUrl("anasayfa", "", result.error));
}

export async function saveGalleryPhoto(form, keepValuesOnError = false) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  let fields, image;
  try {
    fields = {
      title: value(form, "title", 120, true),
      description: value(form, "description", 500),
      category: value(form, "category", 40, true),
    };
    if (!Object.hasOwn(galleryCategories, fields.category)) throw new InputError("Geçerli bir galeri kategorisi seçin.");
    const file = form.get("image");
    if (!id && !file?.size) throw new InputError("Galeriye eklemek için bir fotoğraf seçin.");
    image = await selectedImage(file, fields.title);
  } catch (error) {
    return writeError(error, "galeri", id, keepValuesOnError);
  }

  const result = await mutate("galeri", id, (catalog) => {
    const photos = galleryPhotos(catalog);
    const old = id ? find(photos, id) : null;
    const photo = {
      ...old, ...fields,
      id: id || randomUUID(),
      src: image?.url ?? old.src,
      alt: !image && old?.alt && old.alt !== old.title ? old.alt : fields.title,
    };
    catalog.galleryPhotos = old ? photos.map((entry) => entry.id === id ? photo : entry) : [photo, ...photos];
  }, "", true);
  if (result.error) {
    await discardUnusedMedia(imageMediaKey(image?.url));
    if (keepValuesOnError) return result;
    redirect(editorUrl("galeri", id, result.error));
  }
  if (keepValuesOnError) return result;
  redirect(result.next);
}

export async function deleteGalleryPhoto(form) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  await mutate("galeri", id, (catalog) => {
    if (form.get("confirmation") !== "delete") throw new InputError("Fotoğrafı silmek için işlemi onaylayın.");
    const photos = galleryPhotos(catalog);
    find(photos, id);
    catalog.galleryPhotos = photos.filter((photo) => photo.id !== id);
    catalog.galleryHiddenPhotoIds = [...new Set([...(catalog.galleryHiddenPhotoIds ?? []), id])];
  }, "");
}

function galleryVideoEditorUrl(status, slug) {
  const params = new URLSearchParams({ gorunum: "galeri", kategori: "videolar", durum: status });
  if (slug) params.set("id", slug);
  return `/admin?${params}#yonetim-editoru`;
}

function revalidateGalleryVideos() {
  revalidatePath("/admin");
  revalidatePath("/galeri", "layout");
  revalidatePath("/sitemap.xml");
}

export async function saveGalleryVideo(form, keepValuesOnError = false) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  let savedSlug, upload, pending;
  try {
    if (id && !/^[a-z0-9-]{1,120}$/.test(id)) throw new InputError("Video kaydı geçersiz.");
    const title = value(form, "title", 120, true);
    const file = form.get("video");
    const base = id || slugify(title);
    if (id && file?.size) {
      const catalog = await readCatalog();
      if (!catalog.available || !galleryVideoRecords(catalog).some(({ slug }) => slug === id)) {
        throw new InputError("Video bulunamadı. Listeyi yenileyin.");
      }
    }
    upload = !id || file?.size ? await uploadGalleryVideo(file).catch((error) => {
      throw new InputError(error.message);
    }) : null;
    await changeCatalog((catalog) => {
      const records = galleryVideoRecords(catalog);
      const current = records.find(({ slug }) => slug === id);
      if (id && !current) throw new InputError("Video bulunamadı. Listeyi yenileyin.");
      const duplicate = upload && records.find(({ slug, account, publicId, digest }) =>
        slug !== id && account === upload.account && (publicId === upload.publicId || digest === upload.digest));
      if (duplicate) {
        if (id) throw new InputError("Bu dosya başka bir video kaydında kullanılıyor.");
        savedSlug = duplicate.slug;
        pending = queueUnusedMedia(catalog, [cloudinaryVideoKey(upload)]);
        return;
      }
      const slugs = new Set([...records.map(({ slug }) => slug), ...(catalog.galleryHiddenVideoSlugs ?? [])]);
      let slug = base;
      for (let index = 2; !current && slugs.has(slug); index++) {
        const suffix = `-${index}`;
        slug = base.slice(0, 120 - suffix.length).replace(/-$/, "") + suffix;
      }
      const fields = { ...current, ...(upload && upload.digest !== current?.digest ? upload : {}), slug, title };
      const saved = catalog.galleryVideos ?? [];
      catalog.galleryVideos = saved.some((record) => record.slug === slug)
        ? saved.map((record) => record.slug === slug ? fields : record)
        : [fields, ...saved];
      savedSlug = slug;
      pending = queueUnusedMedia(catalog, [current && cloudinaryVideoKey(current), upload && cloudinaryVideoKey(upload)]);
    });
  } catch (error) {
    if (upload) await discardUnusedMedia(cloudinaryVideoKey(upload));
    const message = error instanceof InputError ? error.message : "Video kaydedilemedi. Aynı dosyayı tekrar yükleyebilirsiniz.";
    if (keepValuesOnError) return { error: message };
    redirect(galleryVideoEditorUrl(message, id));
  }
  revalidateGalleryVideos();
  if (pending) pending = await cleanPendingMedia().catch(() => pending);
  const next = galleryVideoEditorUrl(pending ? mediaPendingMessage : "saved", savedSlug);
  if (keepValuesOnError) return { next };
  redirect(next);
}

export async function deleteGalleryVideo(form) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  if (form.get("confirmation") !== "delete" || !/^[a-z0-9-]{1,120}$/.test(id)) {
    redirect(galleryVideoEditorUrl("Videoyu silmek için işlemi onaylayın.", id));
  }
  let pending = 0;
  try {
    await changeCatalog((catalog) => {
      const video = galleryVideoRecords(catalog).find(({ slug }) => slug === id);
      if (!video) {
        pending = catalog.pendingMediaDeletes?.length ?? 0;
        return;
      }
      catalog.galleryVideos = (catalog.galleryVideos ?? []).filter(({ slug }) => slug !== id);
      catalog.galleryHiddenVideoSlugs = [...new Set([...(catalog.galleryHiddenVideoSlugs ?? []), id])];
      pending = queueUnusedMedia(catalog, [cloudinaryVideoKey(video)]);
    });
  } catch {
    redirect(galleryVideoEditorUrl("Video silinemedi. Tekrar deneyin.", id));
  }
  revalidateGalleryVideos();
  if (pending) pending = await cleanPendingMedia().catch(() => pending);
  redirect(galleryVideoEditorUrl(pending ? "Video galeriden kaldırıldı. Cloudinary silme işlemi bekliyor." : "Video galeriden kaldırıldı."));
}

export async function saveGalleryIntro(form, keepValuesOnError = false) {
  await adminOnly();
  return mutate("galeri", "", (catalog) => {
    const photos = galleryPhotos(catalog);
    const count = Math.min(3, photos.length);
    const ids = Array.from({ length: count }, (_, index) => value(form, `introPhoto${index + 1}`, 80, true));
    if (new Set(ids).size !== ids.length) throw new InputError("Her konum için farklı bir fotoğraf seçin.");
    ids.forEach((id) => find(photos, id));
    catalog.galleryIntroIds = ids;
  }, "", keepValuesOnError);
}

export async function saveBlogPost(form, keepValuesOnError = false) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  const postId = id || randomUUID();
  let fields, image, alt;
  try {
    fields = {
      title: value(form, "title", 120, true),
      summary: value(form, "summary", 160, true),
      body: value(form, "body", 30000, true),
      status: value(form, "status", 10, true),
      serviceSlug: value(form, "serviceSlug", 80),
    };
    if (!["draft", "published"].includes(fields.status)) throw new InputError("Geçerli bir yayın durumu seçin.");
    const service = services.find(({ slug }) => slug === fields.serviceSlug);
    if (fields.serviceSlug && !service) throw new InputError("Geçerli bir hizmet seçin.");
    const serviceSummary = value(form, "serviceSummary", serviceSummaryLimit);
    fields.serviceSummary = service && serviceSummary !== service.summary ? serviceSummary : "";
    if (!id) slugify(fields.title);
    alt = value(form, "imageAlt", 160);
    const file = form.get("image");
    if (file?.size && !alt) throw new InputError("Kapak görselinin ne gösterdiğini açıklayan bir alt metin yazın.");
    image = await selectedImage(file, alt);
  } catch (error) {
    return writeError(error, "blog", id, keepValuesOnError);
  }

  const result = await mutate("blog", id, (catalog) => {
    const posts = blogPosts(catalog);
    const old = id ? find(posts, id) : null;
    const base = old?.slug ?? slugify(fields.title);
    let slug = base;
    if (!old) {
      const used = new Set(posts.map((post) => post.slug));
      for (let index = 2; used.has(slug); index++) {
        const suffix = `-${index}`;
        slug = base.slice(0, 120 - suffix.length).replace(/-$/, "") + suffix;
      }
    }
    const now = new Date().toISOString();
    const cover = image ? { src: image.url, alt } : form.get("removeCover") === "on" ? null :
      old?.cover ? { ...old.cover, alt: alt || old.cover.alt } : null;
    const post = {
      ...old, ...fields, id: postId, slug, cover, updatedAt: now,
      ...(!old && { createdAt: now }),
      publishedAt: old?.publishedAt ?? (fields.status === "published" && !old?.dateLabel ? now : null),
    };
    catalog.blogPosts = old ? posts.map((entry) => entry.id === id ? post : entry) : [...posts, post];
  }, "", true);
  if (result.error) await discardUnusedMedia(imageMediaKey(image?.url));
  if (keepValuesOnError) return result;
  redirect(result.next ?? editorUrl("blog", id, result.error));
}

export async function deleteBlogPost(form) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  await mutate("blog", id, (catalog) => {
    if (form.get("confirmation") !== "delete") throw new InputError("Yazıyı silmek için işlemi onaylayın.");
    const posts = blogPosts(catalog);
    find(posts, id);
    catalog.blogPosts = posts.filter((post) => post.id !== id);
    if (catalog.blogOrder) catalog.blogOrder = catalog.blogOrder.filter((postId) => postId !== id);
  }, "");
}

export async function moveBlogPost(form) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  const selectedId = String(form.get("selectedId") ?? "");
  const direction = form.get("direction");
  await mutate("blog", selectedId, (catalog) => {
    if (!["top", "up", "down"].includes(direction)) throw new InputError("Geçerli bir sıralama işlemi seçin.");
    const order = orderedBlogPosts(catalog).map((post) => post.id);
    const from = order.indexOf(id);
    if (from === -1) throw new InputError("Yazı bulunamadı. Listeyi yenileyin.");
    const to = direction === "top" ? 0 : from + (direction === "up" ? -1 : 1);
    if (to < 0 || to >= order.length || from === to) return;
    order.splice(from, 1);
    order.splice(to, 0, id);
    catalog.blogOrder = order;
  });
}

export async function login(form) {
  let result;
  try {
    result = await authenticate(String(form.get("username") ?? "").trim(), String(form.get("password") ?? ""));
  } catch {
    result = "database";
  }
  redirect(result === "ok" ? "/admin" : `/admin/giris?durum=${result}`);
}

export async function logout() {
  await clearAdminSession();
  redirect("/admin/giris");
}

export async function saveCategory(form, keepValuesOnError = false) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  const categoryId = id || randomUUID();
  return mutate("kategoriler", id, (catalog) => {
    const old = id ? find(catalog.categories, id) : null;
    const name = value(form, "name", 90, true);
    const slug = slugify(name);
    uniqueSlug(catalog.categories, slug, id);
    const parentId = value(form, "parentId", 36) || null;
    if (parentId) find(catalog.categories, parentId);
    const order = Number(value(form, "order", 4));
    if (!Number.isInteger(order) || order < 0 || order > 9999) throw new InputError("Sıra 0 ile 9999 arasında olmalı.");
    const category = { id: categoryId, name, slug, parentId, order, summary: value(form, "summary", 160) };
    catalog.categories = old ? catalog.categories.map((item) => item.id === id ? category : item) : [...catalog.categories, category];
    for (const item of catalog.categories) {
      const trail = categoryTrail(catalog.categories, item.id);
      if (trail.length > 3 || trail[0]?.parentId !== null) {
        throw new InputError("Kategoriler en fazla üç seviyeli olabilir ve kendi altına taşınamaz.");
      }
    }
  }, "", keepValuesOnError);
}

export async function deleteCategory(form) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  await mutate("kategoriler", id, (catalog) => {
    if (form.get("confirmation") !== "delete") throw new InputError("Kategoriyi silmek için işlemi onaylayın.");
    find(catalog.categories, id);
    if (catalog.categories.some((item) => item.parentId === id) || catalog.products.some((item) => item.categoryId === id)) {
      throw new InputError("Önce bu kategorideki ürünleri ve alt kategorileri taşıyın.");
    }
    catalog.categories = catalog.categories.filter((item) => item.id !== id);
  }, "");
}

function imageSignature(payload) {
  return createHmac("sha256", env.ADMIN_SESSION_SECRET).update("catalog-image:").update(payload).digest();
}

function readImageReceipt(receipt) {
  const [payload, signature, extra] = receipt.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const provided = Buffer.from(signature, "base64url");
  const expected = imageSignature(payload);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return null;
  return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
}

export async function discardProductImage(receipt) {
  await adminOnly();
  const key = typeof receipt === "string" ? imageMediaKey(readImageReceipt(receipt)?.image?.url) : null;
  if (!key) return { error: "Yüklenen görsel bulunamadı." };
  const pending = await discardUnusedMedia(key);
  revalidatePath("/admin");
  return pending ? { error: "Cloudinary temizliği tamamlanmadı. Tekrar deneyin." } : {};
}

export async function uploadProductImage(form) {
  await adminOnly();
  try {
    const productId = value(form, "id", 128);
    const image = await selectedImage(form.get("image"), "");
    if (!image) throw new InputError("Yüklenecek görseli seçin.");
    const payload = Buffer.from(JSON.stringify({ productId, image })).toString("base64url");
    return { receipt: `${payload}.${imageSignature(payload).toString("base64url")}` };
  } catch (error) {
    return { error: error instanceof InputError ? error.message : "Görsel yüklenemedi. Tekrar deneyin." };
  }
}

function resolveImageOrder(raw, existing, productId, title) {
  if (raw === null) return existing;
  const invalid = () => new InputError("Görsel sırası kaydedilemedi. Seçimleri kontrol edin.");
  let order;
  try {
    order = JSON.parse(raw);
  } catch {
    throw invalid();
  }
  if (!Array.isArray(order?.previousIds) || !Array.isArray(order?.entries)) throw invalid();
  if (JSON.stringify(order.previousIds) !== JSON.stringify(existing.map(({ id }) => id))) {
    throw new InputError("Ürün görselleri başka bir oturumda değiştirildi. Sayfayı yenileyin.");
  }
  const byId = new Map(existing.map((image) => [image.id, image]));
  const used = new Set();
  return order.entries.map((entry) => {
    let image;
    if (typeof entry?.id === "string") {
      image = byId.get(entry.id);
    } else if (typeof entry?.receipt === "string") {
      const uploaded = readImageReceipt(entry.receipt);
      if (!uploaded || uploaded.productId !== productId) throw invalid();
      image = { ...uploaded.image, alt: `${title} ürün görseli`.slice(0, 160) };
    }
    if (!image?.id || used.has(image.id)) throw invalid();
    used.add(image.id);
    return image;
  });
}

export async function saveProduct(form, keepValuesOnError = false) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  const productId = id || randomUUID();
  let fields;
  try {
    const name = value(form, "name", 110, true);
    const brand = value(form, "brand", 60, true);
    const model = value(form, "model", 90, true);
    const categoryId = value(form, "categoryId", 36, true);
    const status = value(form, "status", 10, true);
    if (!["draft", "published", "archived"].includes(status)) throw new InputError("Geçerli bir yayın durumu seçin.");
    fields = {
      name, brand, model, categoryId, status, specs: parseSpecs(value(form, "specs", 4000)),
      summary: value(form, "summary", 160, true),
      description: value(form, "description", 5000),
    };
  } catch (error) {
    return writeError(error, "urunler", id, keepValuesOnError);
  }
  return mutate("urunler", id, (catalog) => {
    const old = id ? find(catalog.products, id) : null;
    find(catalog.categories, fields.categoryId);
    const images = resolveImageOrder(form.get("imageOrder"), old?.images ?? [], id, productTitle(fields));
    const product = {
      ...old, ...fields, id: productId,
      slug: old?.slug ?? nextProductSlug(catalog.products, fields),
      images,
      updatedAt: new Date().toISOString(),
    };
    catalog.products = old ? catalog.products.map((item) => item.id === id ? product : item) : [...catalog.products, product];
  }, "", keepValuesOnError);
}

export async function saveBrand(form, keepValuesOnError = false) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  let name;
  let image;
  try {
    name = value(form, "name", 60, true);
    if (!normalizeProductText(name)) throw new InputError("Marka adı için harf veya rakam girin.");
    if (!id && !form.get("image")?.size) throw new InputError("Marka logosu için bilgisayarınızdan bir görsel seçin.");
    image = await selectedImage(form.get("image"), name, { logo: true });
  } catch (error) {
    return writeError(error, "markalar", id, keepValuesOnError);
  }
  const result = await mutate("markalar", id, (catalog) => {
    const brands = partnerBrands(catalog);
    const old = id ? find(brands, id) : null;
    const normalized = normalizeProductText(name);
    if (brands.some((brand) => brand.id !== id && normalizeProductText(brand.name) === normalized)) {
      throw new InputError("Bu marka adı zaten kayıtlı.");
    }
    const brand = { id: id || randomUUID(), name, image: { ...(image ?? old.image), alt: name } };
    catalog.brands = old ? brands.map((entry) => entry.id === id ? brand : entry) : [...brands, brand];
    if (old && old.name !== name) {
      const now = new Date().toISOString();
      for (const product of catalog.products) {
        if (normalizeProductText(product.brand) === normalizeProductText(old.name)) {
          product.brand = name;
          product.updatedAt = now;
        }
      }
    }
  }, "", true);
  if (result.error) await discardUnusedMedia(imageMediaKey(image?.url));
  if (keepValuesOnError) return result;
  redirect(result.next ?? editorUrl("markalar", id, result.error));
}

export async function deleteBrand(form) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  await mutate("markalar", id, (catalog) => {
    if (form.get("confirmation") !== "delete") throw new InputError("Markayı silmek için işlemi onaylayın.");
    const brands = partnerBrands(catalog);
    const brand = find(brands, id);
    if (catalog.products.some((product) => normalizeProductText(product.brand) === normalizeProductText(brand.name))) {
      throw new InputError("Markayı silmeden önce bu markaya bağlı ürünlerin markasını değiştirin.");
    }
    catalog.brands = brands.filter((item) => item.id !== id);
  }, "");
}

export async function deleteProduct(form) {
  await adminOnly();
  const id = String(form.get("id") ?? "");
  await mutate("urunler", id, (catalog) => {
    if (form.get("confirmation") !== "delete") throw new InputError("Ürünü silmek için işlemi onaylayın.");
    find(catalog.products, id);
    catalog.products = catalog.products.filter((item) => item.id !== id);
  }, "");
}
