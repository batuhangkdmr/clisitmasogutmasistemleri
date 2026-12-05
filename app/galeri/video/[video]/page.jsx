import Link from "next/link";
import { notFound } from "next/navigation";
import Breadcrumb from "../../../components/Breadcrumb";
import SiteFooter from "../../../components/SiteFooter";
import SiteHeader from "../../../components/SiteHeader";
import { readCatalog } from "../../../lib/catalog-store";
import { galleryVideos, galleryVideosPath, galleryVideosTitle } from "../../../lib/gallery-videos";
import { pageMetadata } from "../../../lib/seo";
import { site } from "../../../lib/site";

async function findVideo(params) {
  const [{ video: slug }, catalog] = await Promise.all([params, readCatalog()]);
  const video = galleryVideos(catalog).find((entry) => entry.slug === slug);
  if (!video) notFound();
  return video;
}

export async function generateMetadata({ params }) {
  const video = await findVideo(params);
  return pageMetadata({
    path: video.path,
    title: `${video.title} | ${galleryVideosTitle}`,
    description: video.description,
    image: { url: video.poster, alt: video.title },
  });
}

export default async function WatchPage({ params }) {
  const video = await findVideo(params);
  const schema = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: video.title,
    description: video.description,
    thumbnailUrl: [video.poster],
    uploadDate: video.uploadDate,
    duration: `PT${Math.round(video.duration)}S`,
    contentUrl: video.src,
    url: new URL(video.path, site.url).href,
  };

  return (
    <>
      <SiteHeader />
      <main className="projects-page project-watch-page">
        <div className="container">
          <Breadcrumb title={video.title} path={video.path} parents={[{ name: galleryVideosTitle, href: galleryVideosPath }]} />
          <article className="project-watch">
            <h1>{video.title}</h1>
            <video src={video.src} poster={video.poster} width={video.width} height={video.height}
              controls playsInline muted preload="none" aria-label={video.title} />
            <Link href={`${galleryVideosPath}#proje-videolari`} className="home-text-link">← Videolara dön</Link>
          </article>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
