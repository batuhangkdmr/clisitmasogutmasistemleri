"use client";

import Image from "next/image";
import { useState } from "react";

const positions = ["Büyük görsel", "Sağ üst görsel", "Sağ alt görsel"];

export default function GalleryIntroFields({ photos, initialIds }) {
  const [selection, setSelection] = useState(initialIds);

  function selectPhoto(index, photoId) {
    setSelection((current) => current.map((selected, position) => (index === position ? photoId : selected)));
  }

  return (
    <div className="admin-gallery-intro-slots">
      {selection.map((id, index) => {
        const photo = photos.find((item) => item.id === id);
        return (
          <div className="admin-gallery-intro-slot" key={positions[index]}>
            <input type="hidden" name={`introPhoto${index + 1}`} value={id} />
            <div className="admin-gallery-intro-preview">
              {photo ? (
                <Image key={photo.id} src={photo.src} alt={photo.title} fill sizes="(max-width: 620px) 85vw, 310px" />
              ) : (
                <span className="admin-gallery-intro-empty">Galeriden görsel seçin</span>
              )}
            </div>
            <p className="admin-gallery-intro-label">{positions[index]}</p>
            <ul className="admin-gallery-intro-choices">
              {photos.map((item) => {
                const active = item.id === id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={active ? "is-selected" : undefined}
                      aria-pressed={active}
                      aria-label={`${item.title} · ${item.number}${active ? " (seçili)" : ""}`}
                      onClick={() => selectPhoto(index, item.id)}
                    >
                      <span className="admin-gallery-intro-choice-image">
                        <Image src={item.src} alt="" fill sizes="72px" />
                      </span>
                      <span className="admin-gallery-intro-choice-title">{item.number}. {item.title}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
