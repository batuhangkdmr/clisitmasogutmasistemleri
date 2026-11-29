import { blogPagePath, blogPageSize, blogPath, publishedBlogPosts } from "./lib/blog";
import { catalogUrl } from "./lib/catalog-results";
import { publishedCatalog } from "./lib/catalog-store";
import { categoryTrail, productPath } from "./lib/catalog-view";
import { galleryPageSize, galleryPageUrl, galleryPhotos } from "./lib/gallery";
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
  { path: "/galeri", changeFrequency: "weekly", priority: 0.7 },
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

function entry(path, extras = {}) {
  return { url: new URL(path, site.url).href, ...extras };
}

export default async function sitemap() {
  const catalog = await publishedCatalog();
  const { categories, products } = catalog;
  const posts = publishedBlogPosts(catalog);
  const photos = catalog.available ? galleryPhotos(catalog) : [];

  const categorySlugs = new Set(
    products.flatMap((product) =>
      categoryTrail(categories, product.categoryId).map(({ slug }) => slug),
    ),
  );

  const blogPages = Math.max(1, Math.ceil(posts.length / blogPageSize));
  const galleryPages = Math.max(1, Math.ceil(photos.length / galleryPageSize));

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
    ...Array.from({ length: Math.max(0, galleryPages - 1) }, (_, index) =>
      entry(galleryPageUrl(index + 2), { changeFrequency: "weekly", priority: 0.5 }),
    ),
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
