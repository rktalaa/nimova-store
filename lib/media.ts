import { eq } from "drizzle-orm";
import { db, t } from "@/db";

export const MEDIA_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };

const slug = (name: string) => name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "image";

/** Saves a picture in the database and returns the address it is served at. */
export async function saveMedia(buf: ArrayBuffer | Buffer, type: string, name: string, source?: string) {
  const ext = MEDIA_TYPES[type];
  if (!ext) throw new Error(`Unsupported picture type ${type}`);
  const d = db();
  if (source) {
    const [have] = await d.select({ id: t.media.id, name: t.media.name }).from(t.media).where(eq(t.media.source, source));
    if (have) return `/media/${have.id}/${have.name}`;
  }
  const bytes = Buffer.from(buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf);
  const file = `${slug(name)}.${ext}`;
  const [row] = await d.insert(t.media).values({ name: file, type, data: bytes.toString("base64"), bytes: bytes.length, source: source ?? null })
    .returning({ id: t.media.id });
  return `/media/${row.id}/${file}`;
}

/** Downloads a picture from another site and keeps a copy here. Returns null when it can't. */
export async function copyToMedia(url: string, name?: string) {
  try {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(30000) });
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!res.ok || !MEDIA_TYPES[type]) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 6 * 1024 * 1024) return null;
    return await saveMedia(buf, type, name ?? new URL(url).pathname.split("/").pop() ?? "image", url);
  } catch {
    return null;
  }
}
