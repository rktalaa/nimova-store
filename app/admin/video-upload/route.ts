import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { can, currentAdmin } from "@/lib/admin-auth";
import { VIDEO_MAX, VIDEO_TYPES, uploadsReady } from "@/lib/upload";

export const dynamic = "force-dynamic";

/** Hands a signed-in admin with the Products tab a short-lived token to upload one video to the Blob store. */
export async function POST(req: Request) {
  if (!uploadsReady()) return Response.json({ error: "Video upload needs a Blob store connected in Vercel. Paste a YouTube or Vimeo link for now." }, { status: 400 });
  const body = (await req.json().catch(() => null)) as HandleUploadBody | null;
  if (!body) return Response.json({ error: "Bad request." }, { status: 400 });
  try {
    const res = await handleUpload({
      body, request: req,
      onBeforeGenerateToken: async (pathname) => {
        const me = await currentAdmin();
        if (!me || !can(me, "products")) throw new Error("Sign in with access to Products first.");
        if (!pathname.startsWith("products/videos/")) throw new Error("Wrong folder.");
        return { allowedContentTypes: VIDEO_TYPES, maximumSizeInBytes: VIDEO_MAX, addRandomSuffix: true };
      },
    });
    return Response.json(res);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "The upload didn't work." }, { status: 400 });
  }
}
