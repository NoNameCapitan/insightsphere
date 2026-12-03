"use client";

import Link from "next/link";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";
import { NavigationLocation } from "./NavigationLocation";
import { URGENT_TRANSITION } from "@/lib/motion";

const LINKS: { href: string; label: string; urgent?: boolean; match: (p: string) => boolean }[] = [
  { href: URGENT_RESULTS_HREF, label: "Терміново", urgent: true, match: (p) => p === URGENT_RESULTS_HREF },
  { href: "/help", label: "Підбір допомоги", match: (p) => p === "/help" },
  { href: "/nearby", label: "Знайти", match: (p) => p === "/nearby" || p.startsWith("/place") },
  { href: "/my-pets", label: "Мої тварини", match: (p) => p.startsWith("/my-pets") },
  { href: "/care", label: "Догляд", match: (p) => p.startsWith("/care") },
  { href: "/kyiv-updates", label: "Актуальне", match: (p) => p.startsWith("/kyiv-updates") },
  
];

/** Desktop header links with a current-page indicator. */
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
            className={`site-nav__link ${link.urgent ? "site-nav__link--urgent" : ""}`}
            transitionTypes={link.urgent ? URGENT_TRANSITION : undefined}
          >
            {link.label}
          </Link>
        );
      })}
    </div>
  );
}
