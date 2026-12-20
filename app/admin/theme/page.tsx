import { requireAdmin } from "@/lib/admin-auth";
import { COLOUR_LABELS, DEFAULT_COLOURS, FONTS, NAV, defaultFooter, getAnalytics, getTheme } from "@/lib/theme";
import { AnalyticsForm, ThemeForm } from "./theme-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Theme" };

export default async function ThemePage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin("cms");
  const [theme, footer, analytics, sp] = await Promise.all([getTheme(), defaultFooter(), getAnalytics(), searchParams]);
  return (
    <div className="wrap">
      <h1>Theme</h1>
      <p className="date" style={{ marginTop: -8 }}>How the store looks: colours, fonts, logo, the bar above the header, the menu and the footer. Empty colours use the store&apos;s own look. Changes show on the store as soon as you save.</p>
      {sp.saved && <p className="off ok" role="status">Saved. The store shows it now.</p>}
      <ThemeForm
        theme={theme} defaults={{ colours: DEFAULT_COLOURS, nav: NAV, footer }}
        labels={COLOUR_LABELS} fonts={Object.fromEntries(Object.entries(FONTS).map(([k, v]) => [k, v.label]))}
      />
      <AnalyticsForm ga4={analytics.ga4} metaPixel={analytics.metaPixel} />
    </div>
  );
}
