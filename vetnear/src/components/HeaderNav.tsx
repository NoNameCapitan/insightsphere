"use client";

import Link from "next/link";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";
import { NavigationLocation } from "./NavigationLocation";
import { URGENT_TRANSITION } from "@/lib/motion";

const LINKS: { href: string; label: string; urgent?: boolean; match: (p: string) => boolean }[] = [
  { href: URGENT_RESULTS_HREF, label: "Терміново", urgent: true, match: (p) => p === URGENT_RESULTS_HREF },
  { href: "/map", label: "Мапа", match: (p) => p === "/map" },
  { href: "/nearby", label: "Знайти", match: (p) => p === "/nearby" || p.startsWith("/place") },
  { href: "/my-pets", label: "Мої тварини", match: (p) => p.startsWith("/my-pets") },
  { href: "/for-partners", label: "Партнерам", match: p => p === "/for-partners" || p === "/add-place" },
];

/** Desktop header links with a current-page indicator. The rest is in the menu (SiteDrawer). */
export function HeaderNav() {
  return <NavigationLocation>{(location) => <HeaderLinks location={location} />}</NavigationLocation>;
}

function HeaderLinks({ location }: { location: string }) {
  return (
    <div className="hidden min-w-0 items-center gap-0.5 text-sm sm:flex">
      {LINKS.map((link) => {
        const active = link.match(location);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`site-nav__link ${link.href === "/for-partners" ? "max-lg:!hidden" : ""} ${link.urgent ? "site-nav__link--urgent" : ""}`}
            transitionTypes={link.urgent ? URGENT_TRANSITION : undefined}
          >
            {link.label}
          </Link>
        );
      })}
    </div>
  );
}
