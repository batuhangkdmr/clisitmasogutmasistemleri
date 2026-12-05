import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import Breadcrumb from "../components/Breadcrumb";
import SiteFooter from "../components/SiteFooter";
import SiteHeader from "../components/SiteHeader";
import { readCatalog } from "../lib/catalog-store";
import { galleryCategories, galleryImageUrl, galleryIntroPhotos, galleryPageSize, galleryPageUrl, galleryPhotos, galleryPhotosForCategory } from "../lib/gallery";
import { galleryVideoPageSize, galleryVideoPageUrl, galleryVideos, galleryVideosCategory, galleryVideosPath, galleryVideosTitle } from "../lib/gallery-videos";
import { pageMetadata } from "../lib/seo";
import { site } from "../lib/site";
import GalleryViewer from "./GalleryViewer";
import VideoGallery from "./VideoGallery";

const path = "/galeri";
const categoryCovers = {
  "ekip-calismalari": "/assets/galeri-ekip-calismalari-kapak.png",
  "yaptigimiz-iscilikler": "/assets/galeri-iscilikler-kapak.png",
};

async function galleryPage(searchParams, isVideo) {
  const { sayfa, kategori } = await searchParams;
  const category = isVideo ? galleryVideosCategory : kategori;
  if (!isVideo && kategori === galleryVideosCategory) {
    if (sayfa !== undefined && (typeof sayfa !== "string" || !/^[1-9]\d*$/.test(sayfa) || !Number.isSafeInteger(Number(sayfa)))) notFound();
    permanentRedirect(galleryVideoPageUrl(Number(sayfa ?? 1)));
  }
  if (!isVideo && category !== undefined && (typeof category !== "string" || !Object.hasOwn(galleryCategories, category))) notFound();
  const catalog = await readCatalog();
  const photos = catalog.available ? galleryPhotos(catalog) : [];
  const videos = isVideo ? galleryVideos(catalog) : [];
  const filtered = isVideo ? [] : galleryPhotosForCategory(photos, category);
  const pages = Math.max(1, Math.ceil(isVideo ? videos.length / galleryVideoPageSize : filtered.length / galleryPageSize));
  if (sayfa !== undefined && (typeof sayfa !== "string" || !/^[1-9]\d*$/.test(sayfa) || Number(sayfa) > pages)) notFound();
  const page = sayfa === undefined ? 1 : Number(sayfa);
  const visible = filtered.slice((page - 1) * galleryPageSize, page * galleryPageSize);
  return { page, pages, visible, photos, videos: videos.slice((page - 1) * galleryVideoPageSize, page * galleryVideoPageSize),
    category, isVideo, introIds: catalog.galleryIntroIds, available: catalog.available };
}

export async function projectsMetadata(searchParams, videoView = false) {
  const { page, category, isVideo, videos: [video], visible: [photo] } = await galleryPage(searchParams, videoView);
  if (isVideo) {
    return pageMetadata({
      path: galleryVideoPageUrl(page),
      title: `${galleryVideosTitle} | Samsun Isıtma ve Tesisat${page > 1 ? ` – Sayfa ${page}` : ""}`,
      description: page > 1
        ? `CL Isıtma’nın Samsun ve Tekkeköy’deki uygulamalarından saha videoları. Sayfa ${page}.`
        : "CL Isıtma’nın Samsun ve Tekkeköy’deki ısıtma, montaj ve tesisat çalışmalarından saha videolarını izleyin.",
      ...(video && { image: { url: video.poster, alt: video.title } }),
    });
  }
  const title = category ? `Samsun ${galleryCategories[category]}` : "Samsun Isıtma ve Tesisat Projeleri";
  return pageMetadata({
    path: galleryPageUrl(page, category),
    title: page === 1 ? title : `${title} – Sayfa ${page}`,
    description: category
      ? `CL Isıtma’nın Samsun ve Tekkeköy saha galerisinde ${galleryCategories[category]} fotoğraflarını inceleyin${page > 1 ? ` (sayfa ${page})` : ""}.`
      : page === 1
      ? "CL Isıtma’nın Samsun ve Tekkeköy’deki ısıtma, montaj ve tesisat çalışmalarından saha fotoğraflarını ve proje videolarını inceleyin."
      : `CL Isıtma’nın Samsun ve çevresindeki saha uygulamalarını proje galerisinin ${page}. sayfasında inceleyin.`,
    ...(photo && { image: { url: galleryImageUrl(photo.src, { width: 1200, format: "jpg" }), alt: photo.alt || photo.title } }),
  });
}

export default async function ProjectsPage({ searchParams, videoView = false }) {
  const { page, pages, visible, photos, videos, category, isVideo, introIds, available } = await galleryPage(searchParams, videoView);
  const pageUrl = (number) => isVideo ? galleryVideoPageUrl(number) : galleryPageUrl(number, category);
  const pageNumbers = [...new Set([1, Math.max(2, Math.min(page, pages - 1)), pages])]
    .filter((number) => number <= pages);
  const introPhotos = galleryIntroPhotos(photos, introIds);
  const categoryTitle = isVideo ? galleryVideosTitle : galleryCategories[category];
  return (
    <>
      <SiteHeader />
      <main className="projects-page">
        <div className="container">
          <Breadcrumb title={page === 1 ? categoryTitle ?? "Projelerimiz" : `Sayfa ${page}`} path={pageUrl(page)}
            parents={category || page > 1 ? [{ name: "Projelerimiz", href: path },
              ...(category && page > 1 ? [{ name: categoryTitle, href: pageUrl(1) }] : [])] : []} />
          <header className={`projects-intro${introPhotos.length ? " has-collage" : ""}`}>
            <div className="projects-intro-copy">
              <p className="home-kicker">Samsun / Tekkeköy</p>
              <h1>{isVideo ? galleryVideosTitle : "Projelerimiz"}</h1>
              <p>Isıtma, montaj ve tesisat çalışmalarımızdan saha fotoğrafları ve videolar.</p>
              <Link className="button light" href="/iletisim#iletisim-formu">Ücretsiz keşif iste <span aria-hidden="true">→</span></Link>
            </div>
            {introPhotos.length > 0 && <div className="projects-intro-collage" data-count={introPhotos.length}>
              {introPhotos.map(({ id, src, alt, title }, index) => (
                <div key={id} className="projects-intro-tile">
                  <Image src={src} alt={alt || title} fill loading={index === 0 ? "eager" : "lazy"}
                    fetchPriority={index === 0 ? "high" : undefined}
                    sizes={index === 0
                      ? "(max-width: 700px) 58vw, (max-width: 1208px) 31vw, 344px"
                      : "(max-width: 700px) 28vw, (max-width: 1208px) 15vw, 172px"} />
                </div>
              ))}
            </div>}
          </header>
          <section className="projects-collection" aria-label={categoryTitle ?? "Proje fotoğrafları"}>
            <div className="projects-collection-heading" id="project-photos-heading">
              <div>
                {visible.length > 0 && <p>Yakından bakmak için bir fotoğraf seçin.</p>}
              </div>
              <a className="home-text-link" href={site.instagram} target="_blank" rel="noopener noreferrer">Instagram’da daha fazlası ↗</a>
            </div>
            <nav className="projects-category-list" aria-label="Galeri bölümleri">
              {Object.entries(galleryCategories).map(([value, label]) => {
                const cover = categoryCovers[value] ?? photos.find((photo) => photo.category === value)?.src;
                return (
                  <Link key={value} href={`${galleryPageUrl(1, value)}#project-photos-heading`} className="projects-category"
                    aria-current={category === value ? "true" : undefined}>
                    {cover && <Image src={cover} alt="" fill sizes="(max-width: 600px) 47vw, (max-width: 1208px) 32vw, 378px" />}
                    <span>{label} <span aria-hidden="true">→</span></span>
                  </Link>
                );
              })}
              <Link href={`${galleryVideosPath}#project-photos-heading`} prefetch={false} className="projects-category projects-category-video"
                aria-current={isVideo ? "true" : undefined}>
                <Image src="/assets/galeri-sahadan-videolar-kapak.png" alt="" fill
                  sizes="(max-width: 600px) 94vw, (max-width: 1208px) 32vw, 378px" />
                <span>{galleryVideosTitle} <span aria-hidden="true">▶</span></span>
              </Link>
            </nav>
            {category && <Link className="home-text-link projects-category-reset" href={path}>Tüm fotoğraflar</Link>}
            {isVideo ? <VideoGallery videos={videos} /> : visible.length > 0 ? <GalleryViewer photos={visible}>
              {visible.map(({ src, title, alt, description, id }, index) => (
                <article key={id} id={`ornek-${id}`} className="home-project-entry">
                  <a className="home-project-link" href={galleryImageUrl(src, { width: 1600 })}
                    data-photo={index} aria-label={`${title} fotoğrafını büyüt`}>
                    <Image className="home-project-image" src={src} alt={alt || title} width={600} height={900}
                      sizes="(max-width: 480px) calc(50vw - 24px), (max-width: 760px) calc(50vw - 26px), (max-width: 1050px) 31vw, (max-width: 1208px) 23vw, 278px" />
                    <div className="home-project-copy">
                      <h3>{title}</h3>
                      {description?.trim() && <p>{description}</p>}
                    </div>
                  </a>
                </article>
              ))}
            </GalleryViewer> : <p>{available ? "Galeride henüz fotoğraf yok." : "Galeri fotoğrafları şu anda görüntülenemiyor."}</p>}
            {pages > 1 && <nav className="store-pagination projects-pagination" aria-label="Galeri sayfaları">
              {page > 1 && <Link href={pageUrl(page - 1)} prefetch={false} aria-label="Önceki sayfa">←</Link>}
              {pageNumbers.flatMap((number, index) => {
                const link = <Link key={number} href={pageUrl(number)} aria-label={`Sayfa ${number}`} prefetch={false}
                  aria-current={number === page ? "page" : undefined}>{number}</Link>;
                return index > 0 && number - pageNumbers[index - 1] > 1
                  ? [<span key={`gap-${number}`} aria-hidden="true">…</span>, link]
                  : [link];
              })}
              {page < pages && <Link href={pageUrl(page + 1)} prefetch={false} aria-label="Sonraki sayfa">→</Link>}
            </nav>}
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
