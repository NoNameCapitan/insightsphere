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
    const links = [...section.querySelectorAll("a")];
    const routes = links.filter(a => !a.getAttribute("href")!.startsWith("#"));
    expect(routes[0].getAttribute("href")).toBe(URGENT_RESULTS_HREF);
    expect(routes[0].textContent).toContain("Терміново до ветклініки");
    // The second action is the search itself (1.63): submitted empty, it lists everything nearby.
    const submit = section.querySelector('form[role="search"] button[type="submit"]')!;
    expect(submit.textContent).toBe("Знайти поруч");
    expect(routes[0].compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Then the plain ways in, under the search. The medical card lives in the navigation.
    expect(routes.slice(1).map(a => a.getAttribute("href"))).toEqual(["/nearby?openNow=1", "/help", "/lost-found"]);
    // The city is changed on the map further down the page; before the choice is read, the pilot city is shown.
    expect(links.filter(a => a.hash === "#city").length).toBeGreaterThanOrEqual(1);
    expect(section.textContent).toContain("Ваше місто: Київ");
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

  it("opens on the heading itself, read as one sentence however its lines break", () => {
    const section = cover();
    const heading = section.querySelector("h1")!;
    expect(heading.previousElementSibling).toBeNull();
    expect(heading.textContent).toBe("Допомога для тварини. Поруч.");
  });
});
