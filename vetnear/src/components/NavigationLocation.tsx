"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";

type Props = { children: (location: string) => ReactNode };

function NearbyLocation({ children }: Props) {
  const params = useSearchParams();
  return children(params.get("intent") === "urgent" ? URGENT_RESULTS_HREF : "/nearby");
}

/** Other pages can prerender their navigation without reading the query string. */
export function NavigationLocation({ children }: Props) {
  const pathname = usePathname() ?? "/";
  if (pathname !== "/nearby") return children(pathname);
  return (
    <Suspense fallback={children(pathname)}>
      <NearbyLocation>{children}</NearbyLocation>
    </Suspense>
  );
}
