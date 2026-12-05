import records from "./gallery-videos.json";

export const galleryVideosCategory = "videolar";
export const galleryVideosTitle = "Sahadan Videolar";
export const galleryVideosPath = "/galeri/videolar";
export const galleryVideoPageSize = 12;

export function galleryVideoPageUrl(page = 1) {
  return page > 1 ? `${galleryVideosPath}?sayfa=${page}` : galleryVideosPath;
}

export function galleryVideoRecords(catalog) {
  const saved = catalog.galleryVideos ?? [];
  const overrides = new Map(saved.map((record) => [record.slug, record]));
  const originalSlugs = new Set(records.map(({ slug }) => slug));
  const hidden = new Set(catalog.galleryHiddenVideoSlugs ?? []);
  return [
    ...saved.filter(({ slug }) => !originalSlugs.has(slug)),
    ...records.map((record) => overrides.get(record.slug) ?? record),
  ].filter(({ slug }) => !hidden.has(slug));
}

export function galleryVideos(catalog) {
  return galleryVideoRecords(catalog).map((record) => {
    const base = `https://res.cloudinary.com/${record.account}/video/upload`;
    const asset = `v${record.version}/${record.publicId}`;
    return {
      ...record,
      path: `/galeri/video/${record.slug}`,
      src: `${base}/${asset}.mp4`,
      poster: `${base}/c_limit,w_960,q_auto/${asset}.jpg`,
      thumbnail: `${base}/c_fill,g_auto,w_480,h_270,q_auto/${asset}.webp`,
      portraitThumbnail: `${base}/c_limit,w_480,h_854,q_auto/${asset}.webp`,
      description: `${record.title} · CL Isıtma proje arşivi, Samsun / Tekkeköy.`,
    };
  });
}
