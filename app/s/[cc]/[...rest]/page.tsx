import { notFound } from "next/navigation";

/** Any address the shop doesn't have, shown inside the shop's header and footer. */
export default function Missing() {
  notFound();
}
