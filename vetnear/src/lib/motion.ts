// Shared names for page transitions (see app/template.tsx and app/motion.css).
// Urgent navigation never waits on decoration: it uses a near-instant cut.
export const URGENT_TRANSITION = ["urgent"];
export const BACK_TRANSITION = ["nav-back"];

/** How a page enters and leaves, by navigation type. */
export const PAGE_TRANSITION = { urgent: "page-cut", "nav-back": "page-back", default: "page" } as const;

/** Routes where people act under stress or need facts at once: no decorative motion. */
const CALM_PREFIXES = ["/nearby", "/map", "/emergency-vet-near-me", "/place/", "/offline", "/p/", "/lost-found", "/auth", "/admin", "/partner"];
export function isCalmRoute(pathname: string): boolean {
  return CALM_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`));
}
