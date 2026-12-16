import { eq } from "drizzle-orm";
import { db, t } from "@/db";

/** Serves a picture kept in the database. Pictures never change once saved, so browsers and Vercel's cache keep them. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const { id } = await params;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) return new Response("Not found", { status: 404 });
  const [row] = await db().select({ type: t.media.type, data: t.media.data }).from(t.media).where(eq(t.media.id, n));
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(row.data, "base64"), {
    headers: {
      "Content-Type": row.type,
      "Cache-Control": "public, max-age=31536000, immutable",
      // Vercel's own cache keeps it too, so the database is read once per picture, not once per visit.
      "CDN-Cache-Control": "public, max-age=31536000, immutable",
      "Vercel-CDN-Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
