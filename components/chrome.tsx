"use client";
import { usePathname } from "next/navigation";

/** The shop's header and footer, left off the admin pages. */
export function Chrome({ top, bottom, tabbar, children }: { top: React.ReactNode; bottom: React.ReactNode; tabbar?: React.ReactNode; children: React.ReactNode }) {
  const admin = usePathname()?.startsWith("/admin");
  if (admin) return <>{children}</>;
  return <>{top}<main>{children}</main>{bottom}{tabbar}</>;
}
