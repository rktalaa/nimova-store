import { Blocks } from "@/components/blocks";
import { currentCountry, pageBlocks } from "@/lib/store";

export default async function Home() {
  const country = await currentCountry();
  const blocks = await pageBlocks("home", country.code);
  return <Blocks blocks={blocks} country={country} />;
}
