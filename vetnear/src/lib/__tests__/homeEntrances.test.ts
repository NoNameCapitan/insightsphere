// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HomeHero } from "@/components/HomeHero";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";

// Test navigation, not the layered Next image. No browser image work is needed here.
vi.mock("@/components/HeroScene", () => ({ HeroScene: () => null }));

function cover() {
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(createElement(HomeHero));
  return root.querySelector("section")!;
}

describe("Atlas home entrances", () => {
  it("offers direct nearby and urgent routes without expanding or completing anything", () => {
    const links = [...cover().querySelectorAll("a")].filter(a => !a.closest("details"));
    expect(links.slice(0, 3).map(a => a.getAttribute("href"))).toEqual(["/nearby", URGENT_RESULTS_HREF, "/help"]);
    expect(links[0].textContent).toContain("Знайти допомогу поруч");
    expect(links.some(a => a.getAttribute("href") === "/lost-found")).toBe(true);
    expect(links.some(a => a.hash === "#districts")).toBe(true);
  });

  it("keeps named search, quick links and the normal GET path inside one native disclosure", () => {
    const details = cover().querySelector("details")!;
    expect(details.open).toBe(false);
    const form = details.querySelector("form")!;
    expect(form.method).toBe("get");
    expect(form.getAttribute("action")).toBe("/nearby");
    expect(form.querySelector('input[name="q"]')).not.toBeNull();
    expect(details.querySelector('a[href="/lost-found"]')).toBeNull();
    expect(details.querySelector('a[href="/my-pets"]')).not.toBeNull();
  });
});
