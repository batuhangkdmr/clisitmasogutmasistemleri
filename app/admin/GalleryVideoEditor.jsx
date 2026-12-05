"use client";

import Image from "next/image";
import Link from "next/link";
import { galleryVideoFileError, galleryVideoMaxMb } from "../lib/gallery-video-policy.mjs";
import { deleteGalleryVideo, saveGalleryVideo } from "./actions";
import DeleteProduct from "./DeleteProduct";
import EditorForm from "./EditorForm";

async function submitVideo(form, keepValuesOnError) {
  const file = form.get("video");
  const error = !form.get("id") || file?.size ? galleryVideoFileError(file) : null;
  if (error) return { error };
  return saveGalleryVideo(form, keepValuesOnError);
}

export default function GalleryVideoEditor({ configured, video }) {
  return (
    <>
      <h2>{video ? "Videoyu düzenle" : "Video ekle"}</h2>
      {video && <figure className="admin-image-preview">
        <Image src={video.thumbnail} alt="" width={280} height={158} unoptimized />
        <figcaption><Link href={video.path} target="_blank" rel="noopener noreferrer" prefetch={false}>Yayındaki videoyu aç ↗</Link></figcaption>
      </figure>}
      {configured || video ? <EditorForm key={JSON.stringify(video)} save={saveGalleryVideo} submitChanges={submitVideo}>
        {(pending) => <>
          <input type="hidden" name="id" value={video?.slug ?? ""} />
          <label>Video başlığı<input name="title" defaultValue={video?.title} maxLength={120} required />
            <small>Arama ve paylaşım bilgileri başlıktan otomatik oluşturulur.</small>
          </label>
          {configured && <label>{video ? "Video dosyasını değiştir (isteğe bağlı)" : "Video dosyası"}<input name="video" type="file" accept=".mp4,.mov,video/mp4,video/quicktime" required={!video} />
            <small>MP4 veya MOV, en fazla {galleryVideoMaxMb} MB. Ses kaldırılır ve web için optimize edilir.</small>
          </label>}
          {video && !configured && <p className="admin-notice">Dosyayı değiştirmek için Cloudinary ayarları gerekir.</p>}
          <button type="submit" className="button primary" disabled={pending}>{pending ? "Kaydediliyor…" : video ? "Değişiklikleri kaydet" : "Videoyu yayınla"}</button>
          {pending && <p role="status">İşlem tamamlanana kadar bu sayfayı açık bırakın.</p>}
        </>}
      </EditorForm> : <p className="admin-notice">Cloudinary video yükleme ayarları eksik.</p>}
      {video && <DeleteProduct id={video.slug} name={video.title} action={deleteGalleryVideo} label="videoyu" location="galeriden" />}
    </>
  );
}
