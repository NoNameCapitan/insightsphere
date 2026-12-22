"use client";

import { usePathname } from "next/navigation";
import { ViewTransition } from "react";
import { PAGE_TRANSITION, isCalmRoute } from "@/lib/motion";

// A template remounts on every navigation, so each page gets an enter and an
// exit: the old sheet recedes into the paper, the new one rises out of it.
// Header, tab bar and footer stay put (named and frozen in motion.css).
// Updates inside a page (filters, search params) never animate here.
// Calm routes (search, urgent help, a clinic's page, a found pet's passport)
// get no decorative reveals: content there is shown at once.
export default function PageTemplate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const turn = isCalmRoute(pathname) ? "page-cut" : PAGE_TRANSITION;
  return (
    <ViewTransition enter={turn} exit={turn} default="none">
      <div className="page-sheet" data-motion={isCalmRoute(pathname) ? "calm" : "full"}>{children}</div>
    </ViewTransition>
  );
}
