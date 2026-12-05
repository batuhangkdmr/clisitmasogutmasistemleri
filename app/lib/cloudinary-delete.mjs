import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { env } from "node:process";
import { URLSearchParams } from "node:url";

const imageId = /^cl-isitma\/(?:katalog|site)\/[a-z\d-]+$/i;
const videoId = /^cl-isitma\/galeri-videolari\/[a-z\d-]+$/i;

export function cloudinaryVideoKey({ account, publicId }) {
  return account === env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME && videoId.test(publicId) ? `video:${publicId}` : null;
}

export function cloudinaryImageKey(url) {
  const cloud = env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const prefix = `https://res.cloudinary.com/${cloud}/image/upload/`;
  if (!cloud || typeof url !== "string" || !url.startsWith(prefix)) return null;
  const match = url.slice(prefix.length).split(/[?#]/, 1)[0]
    .match(/(?:^|\/)(?:v\d+\/)?(cl-isitma\/(?:katalog|site)\/[a-z\d-]+)(?:\.[a-z\d]+)?$/i);
  return match?.[1] ?? null;
}

export async function destroyCloudinaryMedia(mediaKey) {
  const { NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = env;
  const isVideo = mediaKey.startsWith("video:");
  const publicId = isVideo ? mediaKey.slice(6) : mediaKey;
  const resource = isVideo ? "video" : "image";
  if (!cloud || !key || !secret || !(isVideo ? videoId : imageId).test(publicId)) return false;

  const base = `https://api.cloudinary.com/v1_1/${cloud}`;
  const authorization = `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`;
  const admin = (path, method = "GET") => globalThis.fetch(`${base}${path}`, {
    method, headers: { Authorization: authorization }, signal: globalThis.AbortSignal.timeout(6500),
  });

  try {
    const details = await admin(`/resources/${resource}/upload/${encodeURIComponent(publicId)}`);
    if (details.status !== 404) {
      if (!details.ok) return false;
      const { asset_id: assetId } = await details.json();
      if (!/^[a-f0-9]{32}$/i.test(assetId ?? "")) return false;
      const backup = await admin(`/resources/backup/${assetId}?all=true`, "DELETE");
      if (!backup.ok && backup.status !== 404) {
        if (backup.status !== 400) return false;
        const { error } = await backup.json();
        if (error?.message !== "No backup versions found for this asset") return false;
      }
    }
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHash("sha1").update(`invalidate=true&public_id=${publicId}&timestamp=${timestamp}${secret}`).digest("hex");
    const body = new URLSearchParams({ invalidate: "true", public_id: publicId, timestamp, api_key: key, signature });
    const response = await globalThis.fetch(`${base}/${resource}/destroy`, {
      method: "POST", body, signal: globalThis.AbortSignal.timeout(6500),
    });
    if (!response.ok) return false;
    const { result } = await response.json();
    return result === "ok" || result === "not found";
  } catch {
    return false;
  }
}
