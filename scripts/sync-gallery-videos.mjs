import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rename, rm, rmdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const { NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
if (!cloud || !key || !secret || !/^[a-z0-9-]+$/i.test(cloud)) throw new Error("Cloudinary ayarları eksik.");

const manifest = "app/lib/gallery-videos.json";
const previous = JSON.parse(await readFile(manifest, "utf8").catch((error) => {
  if (error.code !== "ENOENT") throw error;
  return "[]";
}));
const root = "public/isgorselleri";
const names = [
  ["broche ısı pompası.mp4", "brocche-isi-pompasi", "Brocche ısı pompası"],
  ["demirdöküm split ısı pompası içerideki sistem.mp4", "demirdokum-split-isi-pompasi", "DemirDöküm split ısı pompasının iç ünitesi"],
  ["çetik kazan.mp4", "cetik-kazan", "Çetik kazan uygulaması"],
  ["samsung monoblok ısı pompası.mp4", "samsung-monoblok-isi-pompasi", "Samsung monoblok ısı pompası"],
  ["tommatech monoblok ısı pompası.mp4", "tommatech-monoblok-isi-pompasi", "TommaTech monoblok ısı pompası"],
  ["tommatech monoblok ısı pompası (2).mp4", "tommatech-monoblok-isi-pompasi-2", "TommaTech monoblok ısı pompası · 2. video"],
  ["tommatech monoblok ısı pompası (3).mp4", "tommatech-monoblok-isi-pompasi-3", "TommaTech monoblok ısı pompası · 3. video"],
  ["yerden ısıtma.mp4", "yerden-isitma", "Yerden ısıtma uygulaması"],
  ["yerden ısıtma (2).mp4", "yerden-isitma-2", "Yerden ısıtma uygulaması · 2. video"],
  ["WhatsApp Video 2026-10-28 at 14.05.30 (3).mp4", "cetik-kazan-saha-videosu", "Çetik kazan saha videosu"],
  ["WhatsApp Video 2026-10-28 at 14.05.30 (4).mp4", "saha-calismasi", "Saha çalışması"],
];
const files = new Map((await readdir(root, { recursive: true })).map((path) => [basename(path), path]));
const ffmpeg = process.argv[2] || "ffmpeg";
const scratch = await mkdtemp(join(tmpdir(), "cl-gallery-videos-"));
const jobs = [];
const seen = new Set();

try {
  for (const [file, slug, title] of names) {
    const source = join(root, files.get(file));
    const digest = createHash("sha256").update(await readFile(source)).digest("hex");
    if (seen.has(digest)) continue;
    seen.add(digest);
    jobs.push({ source, slug, title, digest });
  }
  let index = 0;
  const videos = new Map();
  const failures = [];

  async function upload({ source, slug, title, digest }) {
    const existing = previous.find((video) => video.slug === slug && video.digest === digest && video.account === cloud);
    if (existing) return { ...existing, title };
    const output = join(scratch, `${slug}.mp4`);
    execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-i", source,
      "-map", "0:v:0", "-map_metadata", "-1", "-map_chapters", "-1", "-an",
      "-vf", "scale=w='min(960,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2",
      "-c:v", "libx264", "-preset", "fast", "-crf", "26", "-maxrate", "1500k", "-bufsize", "3M",
      "-pix_fmt", "yuv420p", "-movflags", "+faststart", output]);
    const publicId = `cl-isitma/galeri-videolari/${slug}-${digest.slice(0, 12)}`;
    const params = { overwrite: "false", public_id: publicId, timestamp: String(Math.floor(Date.now() / 1000)) };
    const signatureInput = Object.entries(params).map(([name, value]) => `${name}=${value}`).join("&");
    const signature = createHash("sha1").update(signatureInput + secret).digest("hex");
    const form = new FormData();
    for (const [name, value] of Object.entries({ ...params, signature, api_key: key })) form.set(name, value);
    form.set("file", new Blob([await readFile(output)], { type: "video/mp4" }), `${slug}.mp4`);
    const send = () => fetch(`https://api.cloudinary.com/v1_1/${cloud}/video/upload`, {
      method: "POST", body: form, signal: AbortSignal.timeout(120000),
    });
    const response = await send().catch(send);
    const result = await response.json();
    if (!response.ok || !result.version || !result.duration || !result.width || !result.height || !result.created_at) {
      throw new Error(`${slug}: HTTP ${response.status} ${result.error?.message ?? "eksik yükleme bilgisi"}`);
    }
    console.log(`${slug} yüklendi.`);
    return { slug, title, digest, account: cloud, publicId: result.public_id, version: result.version,
      width: result.width, height: result.height, duration: result.duration, uploadDate: result.created_at, bytes: result.bytes };
  }

  async function worker() {
    while (index < jobs.length) {
      const job = jobs[index++];
      try {
        videos.set(job.slug, await upload(job));
      } catch (error) {
        failures.push(job.slug);
        console.error(`${job.slug}: ${error.message}`);
      }
    }
  }

  await Promise.all(Array.from({ length: 3 }, worker));
  const records = jobs.map(({ slug }) => videos.get(slug) ?? previous.find((video) => video.slug === slug)).filter(Boolean);
  await writeFile(`${manifest}.tmp`, `${JSON.stringify(records, null, 2)}\n`);
  await rename(`${manifest}.tmp`, manifest);
  if (failures.length) throw new Error(`${failures.length} video yüklenemedi.`);
} finally {
  await Promise.all(names.map(([, slug]) => rm(join(scratch, `${slug}.mp4`), { force: true })));
  await rmdir(scratch).catch(() => {});
}
