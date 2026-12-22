// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HomeHero } from "@/components/HomeHero";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";

// Test navigation, not the layered Next image. No browser image work is needed here.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

function cover() {
  const root = document.createElement("div");
  root.innerHTML = renderToStaticMarkup(createElement(HomeHero));
  return root.querySelector("section")!;
}

describe("Atlas home entrances", () => {
  it("puts urgent help first, then nearby, without expanding or completing anything", () => {
    const section = cover();
    const links = [...section.querySelectorAll("a")];
    const routes = links.filter(a => !a.getAttribute("href")!.startsWith("#"));
    expect(routes.slice(0, 2).map(a => a.getAttribute("href"))).toEqual([URGENT_RESULTS_HREF, "/nearby"]);
    // 1.67: «Що сталося?» — five plain scenarios right under the two main actions.
    expect(routes.slice(2, 7).map(a => a.getAttribute("href"))).toEqual([
      "/nearby?intent=urgent&need=poisoning", "/nearby?intent=urgent&need=trauma", "/nearby?intent=urgent&need=seizure",
      "/lost-found", "/nearby?intent=urgent&need=rabies",
    ]);
    // Then the plain ways in, under the search (1.62); a lost pet is no longer repeated there.
    expect(routes.slice(7).map(a => a.getAttribute("href"))).toEqual(["/nearby?openNow=1", "/help", "/my-pets", "/map?city=kyiv"]);
    expect(routes[0].textContent).toContain("Терміново до ветклініки");
    expect(routes[1].textContent).toContain("Знайти поруч");
    expect(links.some(a => a.getAttribute("href") === "/lost-found")).toBe(true);
    // The city is changed on the map further down the page; before the choice is read, the pilot city is shown.
    expect(links.filter(a => a.hash === "#city").length).toBeGreaterThanOrEqual(1);
    expect(section.textContent).toContain("Ваше місто: Київ");
  });

  it("shows Kyiv as a plate drawn from the data, linking to the map (1.66)", () => {
    const section = cover();
    const plate = section.querySelector('a[href="/map?city=kyiv"]');
    expect(plate?.getAttribute("aria-label")).toContain("мапу Києва");
    expect(plate?.querySelectorAll("svg circle").length).toBeGreaterThan(20);
    expect(section.querySelector("img")).toBeNull();
    expect(section.querySelector("dialog")).toBeNull();
    expect(section.querySelector(`a[href="${URGENT_RESULTS_HREF}"]`)).toBeTruthy();
  });

  it("shows the named search at once, on the normal GET path, with nothing folded away (1.62)", () => {
    const section = cover();
    expect(section.querySelector("details")).toBeNull();
    const form = section.querySelector('form[role="search"]') as HTMLFormElement;
    expect(form.method).toBe("get");
    expect(form.getAttribute("action")).toBe("/nearby");
    const input = form.querySelector('input[name="q"]')!;
    expect(section.querySelector(`label[for="${input.id}"]`)?.textContent).toContain("Пошук закладу");
  });

  it("opens on the heading itself, and its dash never starts a line", () => {
    const section = cover();
    const heading = section.querySelector("h1")!;
    expect(heading.previousElementSibling).toBeNull();
    expect(heading.textContent).toContain("тварини\u00a0—");
  });
});
