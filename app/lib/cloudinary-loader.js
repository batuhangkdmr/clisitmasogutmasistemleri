/* global process */
import assets from "./cloudinary-assets.json";

const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
const manifestCloud = Object.values(assets).find((asset) => asset?.account)?.account ?? null;

function activeCloud() {
  return cloud || manifestCloud;
}

export function cloudinaryFiles(directory) {
  const account = activeCloud();
  if (!account) return [];
  const prefix = `/${directory}/`;
  return Object.keys(assets).filter((src) =>
    assets[src].account === account && src.startsWith(prefix) && !src.slice(prefix.length).includes("/")
  ).map((src) => decodeURIComponent(src.slice(prefix.length)));
}

export function mediaUrl(src, { width, format = "auto", quality = "auto:good" } = {}) {
  const asset = Object.hasOwn(assets, src) ? assets[src] : null;
  const account = asset?.account || activeCloud();
  if (!account || !asset) return src;
  const resize = width ? `,c_limit,w_${Math.min(width, asset.width)}` : "";
  return `https://res.cloudinary.com/${account}/image/upload/f_${format},q_${quality}${resize}/v${asset.version}/${asset.id}`;
}

export function cloudinaryAssetUrl(src, transformation = "") {
  const asset = Object.hasOwn(assets, src) ? assets[src] : null;
  const account = asset?.account || activeCloud();
  if (!account || !asset) return null;
  return `https://res.cloudinary.com/${account}/image/upload/${transformation ? `${transformation}/` : ""}v${asset.version}/${asset.id}`;
}

export default function cloudinaryLoader({ src, width }) {
  const account = activeCloud();
  const delivery = account && `https://res.cloudinary.com/${account}/image/upload/`;
  if (delivery && src.startsWith(delivery)) {
    return `${delivery}f_auto,q_auto:good,c_limit,w_${width}/${src.slice(delivery.length)}`;
  }
  return mediaUrl(src, { width });
}
