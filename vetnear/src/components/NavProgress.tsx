"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type State = "idle" | "loading" | "done";

/**
 * An ochre thread under the header from the moment a link is pressed until
 * the next page is on screen: the tap is acknowledged at once, even on a slow
 * network. Decorative only (aria-hidden); reduced motion hides it.
 */
export function NavProgress() {
  const pathname = usePathname();
  const [state, setState] = useState<State>("idle");
  const [arrived, setArrived] = useState(pathname);

  if (arrived !== pathname) {
    setArrived(pathname);
    setState((current) => (current === "loading" ? "done" : current));
  }

  useEffect(() => {
    if (state === "idle") return;
    const timer = window.setTimeout(() => setState("idle"), state === "done" ? 520 : 12_000);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      setState("loading");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return <div className="nav-progress" data-state={state} aria-hidden="true" />;
}
