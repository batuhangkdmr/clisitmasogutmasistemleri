import { createHash, randomUUID } from "node:crypto";
import { Buffer } from "node:buffer";
import { env } from "node:process";
import { galleryVideoFileError } from "./gallery-video-policy.mjs";

export function galleryVideoUploadConfigured() {
  return Boolean(env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}

export async function uploadGalleryVideo(file) {
  const error = galleryVideoFileError(file);
  if (error) throw new Error(error);
  if (!galleryVideoUploadConfigured()) throw new Error("Cloudinary video yükleme ayarları eksik.");

  const { NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: account, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = env;
  const data = Buffer.from(await file.arrayBuffer());
  if (data.toString("ascii", 4, 8) !== "ftyp") throw new Error("Video okunamadı. Geçerli bir MP4 veya MOV dosyası seçin.");
  const digest = createHash("sha256").update(data).digest("hex");
  const publicId = `cl-isitma/galeri-videolari/admin-${randomUUID()}`;
  const params = {
    backup: "false",
    format: "mp4",
    overwrite: "false",
    public_id: publicId,
    timestamp: String(Math.floor(Date.now() / 1000)),
    transformation: "ac_none,c_limit,h_1280,w_1280,q_auto,vc_h264",
  };
  const signed = Object.entries(params).map(([name, value]) => `${name}=${value}`).join("&");
  const signature = createHash("sha1").update(signed + secret).digest("hex");
  const body = new globalThis.FormData();
  for (const [name, value] of Object.entries({ ...params, api_key: key, signature })) body.set(name, value);
  const extension = file.name.toLowerCase().endsWith(".mov") ? "mov" : "mp4";
  body.set("file", new globalThis.Blob([data]), `video.${extension}`);

  const response = await globalThis.fetch(`https://api.cloudinary.com/v1_1/${account}/video/upload`, {
    method: "POST", body, signal: globalThis.AbortSignal.timeout(120000),
  }).catch(() => null);
  if (!response?.ok) throw new Error("Video Cloudinary’ye yüklenemedi. Dosyayı kontrol edip tekrar deneyin.");
  const result = await response.json();
  if (result.public_id !== publicId || result.resource_type !== "video" || result.format !== "mp4" ||
      ![result.version, result.width, result.height, result.duration, result.bytes].every((value) => Number.isFinite(value) && value > 0) ||
      !Number.isFinite(Date.parse(result.created_at))) {
    throw new Error("Cloudinary geçerli bir video bilgisi döndürmedi.");
  }
  return {
    account, publicId, digest, version: result.version, width: result.width, height: result.height,
    duration: result.duration, uploadDate: result.created_at, bytes: result.bytes,
  };
}
