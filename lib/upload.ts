import { put } from "@vercel/blob";
import { saveMedia, copyToMedia } from "./media";

export const blobReady = () => !!process.env.BLOB_READ_WRITE_TOKEN;
/** Uploads always work: to the Blob store when one is connected, otherwise into the database. */
export const uploadsReady = () => true;
const OK_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
const MAX = 4 * 1024 * 1024;

export class UploadError extends Error {}

/** Saves an image to the Vercel Blob store and returns its public address. */
export async function uploadImage(file: File, folder: string) {
  const ext = OK_TYPES[file.type];
  if (!ext) throw new UploadError("Use a JPG, PNG, WebP, GIF or AVIF image.");
  if (file.size > MAX) throw new UploadError("Images must be under 4 MB.");
  if (!blobReady()) return saveMedia(await file.arrayBuffer(), file.type, file.name);
  const base = file.name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60) || "image";
  const blob = await put(`${folder}/${base}.${ext}`, file, { access: "public", addRandomSuffix: true, contentType: file.type });
  return blob.url;
}

/** Copies an image from another site (e.g. Shopify's CDN) into the Blob store. Returns the original link if it can't. */
export async function copyImage(url: string, folder: string) {
  if (!/^https:\/\//.test(url)) return url;
  if (!blobReady()) return (await copyToMedia(url)) ?? url;
  try {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15000) });
    const type = (res.headers.get("content-type") ?? "").split(";")[0];
    if (!res.ok || !OK_TYPES[type]) return url;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 8 * 1024 * 1024) return url;
    const name = (new URL(url).pathname.split("/").pop() ?? "image").replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60) || "image";
    const blob = await put(`${folder}/${name}.${OK_TYPES[type]}`, buf, { access: "public", addRandomSuffix: true, contentType: type });
    return blob.url;
  } catch {
    return url;
  }
}

/** Links typed into the admin: site paths like /img/x.jpg or https addresses only. */
export const okImageUrl = (u: string) => /^\/[^/]/.test(u) || /^https:\/\/[^\s"'<>]+$/.test(u);

export { okVideoUrl, videoEmbed, VIDEO_TYPES, VIDEO_MAX } from "./video";
