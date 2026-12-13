import { can, currentAdmin } from "@/lib/admin-auth";
import { exportProducts } from "@/lib/admin-catalog";

export const dynamic = "force-dynamic";

export async function GET() {
  const me = await currentAdmin();
  if (!me || !can(me, "products")) return new Response("Sign in at /admin first.", { status: 401 });
  return new Response(await exportProducts(), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="nimova-products-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" },
  });
}
