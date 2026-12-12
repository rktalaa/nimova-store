export function PostDate({ d }: { d: Date | null }) {
  if (!d) return null;
  return <time dateTime={d.toISOString()}>{d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time>;
}
