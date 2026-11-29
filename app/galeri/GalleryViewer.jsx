"use client";

import Image from "next/image";
import { useRef, useState } from "react";

const number = (value) => new Intl.NumberFormat("tr-TR").format(value);

export default function GalleryViewer({ photos, children }) {
  const dialog = useRef(null);
  const touchStart = useRef(null);
  const [active, setActive] = useState(null);
  const [loaded, setLoaded] = useState(false);

  function openPhoto(event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a[data-photo]");
    if (!link || !dialog.current?.showModal) return;
    event.preventDefault();
    const index = Number(link.dataset.photo);
    // Aynı fotoğrafa tekrar tıklanınca yükleme durumu sıfırlanmasın.
    if (index !== active) setLoaded(false);
    setActive(index);
    dialog.current.showModal();
  }

  function select(index) {
    if (index === active) return;
    setLoaded(false);
    setActive(index);
  }

  function move(offset) {
    if (photos.length < 2) return;
    select((active + offset + photos.length) % photos.length);
  }

  const photo = active === null ? null : photos[active];
  const thumbCount = Math.min(7, photos.length);
  const thumbStart = Math.max(0, Math.min((active ?? 0) - 3, photos.length - thumbCount));
  return (
    <>
      <div className="project-gallery-grid" onClick={openPhoto}>{children}</div>
      <dialog ref={dialog} className="project-photo-dialog" aria-label="Saha fotoğrafı"
        onClose={() => setActive(null)} onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current.close();
        }}
        onKeyDown={(event) => {
          if (active === null || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }}>
        <div className="project-dialog-content">
          <header className="project-dialog-toolbar">
            <div className="project-dialog-caption">
              <span className="project-dialog-kicker">Saha fotoğrafı</span>
              <strong>{photo?.title}</strong>
              {photo?.description && <p>{photo.description}</p>}
            </div>
            <div className="project-dialog-toolbar-actions">
              {photo && <span className="project-dialog-count" aria-live="polite"
                aria-label={`${photos.length} fotoğraftan ${active + 1}. fotoğraf`}>
                {number(active + 1)} <span>/ {number(photos.length)}</span>
              </span>}
              <button type="button" className="project-dialog-close" aria-label="Fotoğrafı kapat"
                onClick={() => dialog.current.close()} autoFocus>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
          </header>

          {photo && <div className="project-dialog-stage">
            {photos.length > 1 && <button type="button" className="project-dialog-arrow is-previous"
              aria-label="Önceki fotoğraf" onClick={() => move(-1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>}
            <div className="project-dialog-photo"
              onTouchStart={(event) => {
                touchStart.current = event.touches.length === 1 ? event.touches[0] : null;
              }}
              onTouchCancel={() => { touchStart.current = null; }}
              onTouchEnd={(event) => {
                const start = touchStart.current;
                touchStart.current = null;
                if (!start || photos.length < 2 || event.touches.length) return;
                const end = event.changedTouches[0];
                const distance = end.clientX - start.clientX;
                if (Math.abs(distance) > 45 && Math.abs(distance) > Math.abs(end.clientY - start.clientY)) {
                  move(distance < 0 ? 1 : -1);
                }
              }}>
              <Image key={photo.src} src={photo.src} alt={photo.alt || photo.title} width={1400} height={1050}
                quality={85} loading="eager" sizes="(max-width: 760px) 100vw, (max-width: 1200px) 80vw, 1100px"
                onLoad={() => setLoaded(true)} />
              {!loaded && <span className="project-dialog-loading" aria-hidden="true" />}
            </div>
            {photos.length > 1 && <button type="button" className="project-dialog-arrow is-next"
              aria-label="Sonraki fotoğraf" onClick={() => move(1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </button>}
          </div>}

          {photos.length > 1 && <footer className="project-dialog-footer">
            <div className="project-dialog-thumbs" role="group" aria-label="Yakındaki fotoğraflar">
              {photos.slice(thumbStart, thumbStart + thumbCount).map((item, index) => {
                const position = thumbStart + index;
                return <button key={item.id} type="button" className="project-dialog-thumb"
                  aria-label={`${position + 1}. fotoğrafı göster`} aria-current={position === active ? "true" : undefined}
                  onClick={() => select(position)}>
                  <Image src={item.src} alt="" fill sizes="72px" />
                </button>;
              })}
            </div>
            <div className="project-dialog-mobile-previews" role="group" aria-label="Yakındaki fotoğraflar">
              {(photos.length === 2 ? [1] : [-1, 1]).map((offset) => {
                const item = photos[(active + offset + photos.length) % photos.length];
                const direction = offset === -1 ? "Önceki" : "Sonraki";
                return <button key={offset} type="button" className="project-dialog-thumb"
                  aria-label={`${direction} fotoğraf: ${item.title}`} onClick={() => move(offset)}>
                  <Image src={item.src} alt="" fill sizes="88px" />
                </button>;
              })}
            </div>
          </footer>}
        </div>
      </dialog>
    </>
  );
}
