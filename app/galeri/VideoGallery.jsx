import Image from "next/image";
import Link from "next/link";

export default function VideoGallery({ videos }) {
  if (!videos.length) return <p>Galeride henüz video yok.</p>;
  return (
    <section className="projects-videos" id="proje-videolari" aria-labelledby="project-videos-heading">
      <h2 id="project-videos-heading">Uygulama videoları</h2>
      <ul className="projects-video-grid">
        {videos.map((video) => {
          const totalSeconds = Math.round(video.duration);
          const duration = `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
          return (
            <li key={video.slug}>
              <Link href={video.path} prefetch={false} className="projects-video-card">
                <Image className="projects-video-thumbnail" src={video.portraitThumbnail} alt="" fill unoptimized />
                <span className="projects-video-duration" aria-label={`${totalSeconds} saniye`}>{duration}</span>
                <span className="projects-video-play" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M9 5.8v12.4L19 12 9 5.8Z" /></svg>
                </span>
                <span className="projects-video-title">{video.title}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
