import type { Country } from "@/lib/store";

export function NotShipping({ country }: { country: Country }) {
  if (country.enabled) return null;
  return <div className="off"><b>We don't ship to {country.name} yet.</b> Pick another country at the top to see prices and delivery times.</div>;
}
