import { cloudinaryFiles, mediaUrl } from "./cloudinary-loader";
import { featuredProjects, projectImage } from "./home-projects";
import assets from "./cloudinary-assets.json";
import workGallery from "./work-gallery-photos.json";

export const galleryPageSize = 24;
export const galleryCategories = {
  "ekip-calismalari": "Ekip Çalışmaları",
  "yaptigimiz-iscilikler": "Yaptığımız İşçilikler",
};
const teamCategory = "ekip-calismalari";
const workmanshipCategory = "yaptigimiz-iscilikler";

export function galleryPageUrl(page = 1, category) {
  const params = new globalThis.URLSearchParams();
  if (category) params.set("kategori", category);
  if (page > 1) params.set("sayfa", page);
  return params.size ? `/galeri?${params}` : "/galeri";
}

const featured = new Map(featuredProjects);
const available = cloudinaryFiles("galeri").filter((file) => file !== "firmayeri.jpg" && /\.(jpe?g|png|webp)$/i.test(file));
const availableFiles = new Set(available);
const initialPhotos = [
  ...featuredProjects.flatMap(([file, title], index) => availableFiles.has(file)
    ? [{ id: String(index + 1), src: projectImage(file), title, alt: title, featured: true }] : []),
  ...available.filter((file) => !featured.has(file)).sort().map((file, index) => ({
    id: String(featuredProjects.length + index + 1), src: projectImage(file),
    title: "Saha uygulaması",
  })),
];

const importedPhotos = workGallery.photos.filter(({ src }) => Object.hasOwn(assets, src));
const legacyTeamSources = new Set(workGallery.legacyTeamSources);

export function galleryPhotos(catalog) {
  const saved = catalog.galleryPhotos ?? initialPhotos;
  const savedIds = new Set(saved.map(({ id }) => id));
  const hiddenIds = new Set(catalog.galleryHiddenPhotoIds);
  return [...saved, ...importedPhotos.filter(({ id }) => !savedIds.has(id) && !hiddenIds.has(id))]
    .map((photo) => {
      const category = Object.hasOwn(galleryCategories, photo.category) ? photo.category
        : legacyTeamSources.has(photo.src) ? teamCategory : workmanshipCategory;
      if (photo.title !== "Saha uygulaması") return { ...photo, category };
      const title = category === teamCategory ? "Ekibimiz ve çalışmaları" : "Yaptığımız işçilikler";
      return { ...photo, category, title, alt: !photo.alt || photo.alt === photo.title ? title : photo.alt };
    });
}

export function galleryPhotosForCategory(photos, category) {
  if (!category) return photos;
  return photos.filter((photo) => photo.category === category)
    .sort((a, b) => Number(b.id.startsWith("is-")) - Number(a.id.startsWith("is-")));
}

export function galleryIntroPhotos(photos, selectedIds = ["3", "2", "5"]) {
  const byId = new Map(photos.map((photo) => [photo.id, photo]));
  const slots = selectedIds.slice(0, 3).map((id) => byId.get(id));
  const fallback = photos.filter((photo) => !slots.includes(photo));
  return Array.from({ length: 3 }, (_, index) => slots[index] ?? fallback.shift()).filter(Boolean);
}

export function galleryPhotoUrl(photo, index) {
  return `${galleryPageUrl(Math.floor(index / galleryPageSize) + 1)}#ornek-${photo.id}`;
}

export function galleryImageUrl(src, { width, format = "auto" }) {
  if (!src.startsWith("https://res.cloudinary.com/")) return mediaUrl(src, { width, format });
  return src.replace("/image/upload/", `/image/upload/c_limit,w_${width},f_${format},q_auto:good/`);
}
