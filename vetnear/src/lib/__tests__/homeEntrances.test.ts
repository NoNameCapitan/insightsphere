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
  it("puts urgent help first, then nearby, without expanding or completing anything", () => {
    const section = cover();
    const links = [...section.querySelectorAll("a")].filter(a => !a.closest("details"));
    const routes = links.filter(a => !a.getAttribute("href")!.startsWith("#"));
    expect(routes.slice(0, 3).map(a => a.getAttribute("href"))).toEqual([URGENT_RESULTS_HREF, "/nearby", "/help"]);
    expect(routes[0].textContent).toContain("Терміново до ветклініки");
    expect(routes[1].textContent).toContain("Знайти поруч");
    expect(links.some(a => a.getAttribute("href") === "/lost-found")).toBe(true);
    // The city is changed on the map further down the page; before the choice is read, the pilot city is shown.
    expect(links.filter(a => a.hash === "#city").length).toBeGreaterThanOrEqual(1);
    expect(section.textContent).toContain("Ваше місто: Київ");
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
