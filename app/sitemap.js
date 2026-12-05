import { blogPagePath, blogPageSize, blogPath, publishedBlogPosts } from "./lib/blog";
import { catalogUrl } from "./lib/catalog-results";
import { publishedCatalog } from "./lib/catalog-store";
import { categoryTrail, productPath } from "./lib/catalog-view";
import { galleryCategories, galleryImageUrl, galleryPageSize, galleryPageUrl, galleryPhotos, galleryPhotosForCategory } from "./lib/gallery";
import { galleryVideoPageSize, galleryVideoPageUrl, galleryVideos } from "./lib/gallery-videos";
import { servicePath, services } from "./lib/services";
import { site } from "./lib/site";

export const dynamic = "force-dynamic";

const staticEntries = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/hizmetler", changeFrequency: "monthly", priority: 0.9 },
  { path: "/urunler", changeFrequency: "daily", priority: 0.9 },
  { path: "/kurumsal", changeFrequency: "monthly", priority: 0.7 },
  { path: "/nasil-calisiyoruz", changeFrequency: "monthly", priority: 0.7 },
  { path: "/iletisim", changeFrequency: "monthly", priority: 0.8 },
  { path: "/blog", changeFrequency: "weekly", priority: 0.7 },
  { path: "/gizlilik-politikasi", changeFrequency: "yearly", priority: 0.3 },
  { path: "/kvkk-aydinlatma-metni", changeFrequency: "yearly", priority: 0.3 },
  { path: "/cerez-politikasi", changeFrequency: "yearly", priority: 0.3 },
  ...services.map(({ slug }) => ({
    path: servicePath(slug),
    changeFrequency: "monthly",
    priority: 0.8,
  })),
];

// Next's sitemap serializer inserts field values directly into the XML.
function xmlText(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function entry(path, extras = {}) {
  return { url: xmlText(path === "/" ? site.url : new URL(path, site.url).href), ...extras };
}

function galleryEntries(photos, category) {
  const filtered = galleryPhotosForCategory(photos, category);
  const pages = Math.max(category ? 0 : 1, Math.ceil(filtered.length / galleryPageSize));
  return Array.from({ length: pages }, (_, index) => {
    const start = index * galleryPageSize;
    const images = category ? [] : filtered.slice(start, start + galleryPageSize)
      .map(({ src }) => xmlText(galleryImageUrl(src, { width: 1600 })));
    return entry(galleryPageUrl(index + 1, category), {
      changeFrequency: "weekly",
      priority: !category && index === 0 ? 0.7 : 0.5,
      ...(images.length && { images: [...new Set(images)] }),
    });
  });
}

export default async function sitemap() {
  const catalog = await publishedCatalog();
  const { categories, products } = catalog;
  const posts = publishedBlogPosts(catalog);
  const photos = catalog.available ? galleryPhotos(catalog) : [];
  const videos = galleryVideos(catalog);

  const categorySlugs = new Set(
    products.flatMap((product) =>
      categoryTrail(categories, product.categoryId).map(({ slug }) => slug),
    ),
  );

  const blogPages = Math.max(1, Math.ceil(posts.length / blogPageSize));

  return [
    ...staticEntries.map(({ path, changeFrequency, priority }) =>
      entry(path, { changeFrequency, priority }),
    ),
    ...[...categorySlugs].map((slug) =>
      entry(catalogUrl({ kategori: slug }), { changeFrequency: "weekly", priority: 0.7 }),
    ),
    ...Array.from({ length: Math.max(0, blogPages - 1) }, (_, index) =>
      entry(blogPagePath(index + 2), { changeFrequency: "weekly", priority: 0.5 }),
    ),
    ...galleryEntries(photos),
    ...Object.keys(galleryCategories).flatMap((category) => galleryEntries(photos, category)),
    ...Array.from({ length: Math.ceil(videos.length / galleryVideoPageSize) }, (_, index) =>
      entry(galleryVideoPageUrl(index + 1))),
    ...videos.map((video) => entry(video.path, {
      videos: [{
        title: xmlText(video.title),
        description: xmlText(video.description),
        thumbnail_loc: video.poster,
        content_loc: video.src,
        duration: Math.round(video.duration),
        publication_date: video.uploadDate,
      }],
    })),
    ...posts.map((post) =>
      entry(blogPath(post.slug), {
        changeFrequency: "monthly",
        priority: 0.6,
        ...(post.updatedAt && { lastModified: post.updatedAt }),
        ...(post.publishedAt && !post.updatedAt && { lastModified: post.publishedAt }),
      }),
    ),
    ...products.map((product) =>
      entry(productPath(product), {
        changeFrequency: "weekly",
        priority: 0.8,
        ...(product.updatedAt && { lastModified: product.updatedAt }),
      }),
    ),
  ];
}
