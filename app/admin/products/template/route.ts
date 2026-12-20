import { can, currentAdmin } from "@/lib/admin-auth";
import { TEMPLATE_COLUMNS, catalogSetup } from "@/lib/admin-catalog";
import { toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET() {
  const me = await currentAdmin();
  if (!me || !can(me, "products")) return new Response("Sign in at /admin first.", { status: 401 });
  const { currencies, warehouses } = await catalogSetup();
  const header = [...TEMPLATE_COLUMNS,
    ...currencies.flatMap((c) => [`price_${c}`, `compare_${c}`]), ...warehouses.map((w) => `stock_${w}`)];
  const example = ["training-straw-cup", "NIM-CUP-STRAW", "Training Straw Cup 6M+", "Cups", "6M+", "draft", "10", "A first straw cup that doesn't leak.",
    "Weighted straw | Soft spout | Two handles", "Plain text description.", "200", "6 months plus | cups", "https://example.com/cup.jpg",
    "", "12", "8", "8", "5", "Training straw cup for babies 6 months+", "A weighted straw cup with soft spout and two handles. Free delivery over AED 49.",
    ...currencies.flatMap(() => ["", ""]), ...warehouses.map(() => "0")];
  return new Response(toCsv(header, [example]), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="nimova-products-template.csv"', "Cache-Control": "no-store" },
  });
}
