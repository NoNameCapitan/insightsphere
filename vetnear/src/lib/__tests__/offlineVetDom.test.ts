// @vitest-environment jsdom
import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OfflineCityBooks } from "@/components/OfflineCityBooks";
import VetViewPage from "@/app/my-pets/[id]/vet/page";
import { PLACES } from "@/lib/data/places";
import { buildCityBook, CITY_BOOK_SIZE, storeCityBook } from "@/lib/offline/cityBook";

const params = { id: "pet-1" };
vi.mock("next/navigation", () => ({ useParams: () => params, useRouter: () => ({ push: vi.fn() }) }));

async function mount(element: ReactElement) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => { root.render(element); });
  return { container, unmount: async () => { await act(async () => { root.unmount(); }); container.remove(); } };
}

beforeEach(() => { vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); localStorage.clear(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("«Без мережі»: first numbers of the city (1.67)", () => {
  it("explains how the list appears when nothing is saved yet", async () => {
    const view = await mount(createElement(OfflineCityBooks));
    expect(view.container.textContent).toContain("Відкрийте «Знайти» у своєму місті, поки є мережа");
    expect(view.container.querySelector('a[href^="tel:"]')).toBeNull();
    await view.unmount();
  });

  it("shows the saved city with one big call button per number", async () => {
    storeCityBook(buildCityBook({ id: "kyiv", name: "Київ" }, PLACES, new Date("2026-12-22T23:00:00+02:00"))!);
    const view = await mount(createElement(OfflineCityBooks));
    expect(view.container.querySelector("h2")?.textContent).toBe("Перші номери · Київ");
    const calls = [...view.container.querySelectorAll<HTMLAnchorElement>('a[href^="tel:"]')];
    expect(calls.length).toBeGreaterThan(5);
    expect(calls.length).toBeLessThanOrEqual(CITY_BOOK_SIZE);
    expect(calls.every((a) => /^tel:\+?\d{6,}$/.test(a.getAttribute("href")!))).toBe(true);
    expect(calls[0].getAttribute("aria-label")).toContain("Зателефонувати у А-Вет (Оболонь)");
    await view.unmount();
  });
});

describe("«Показати лікарю» (1.67)", () => {
  it("shows the card in large type, keeps the screen on and copies plain text", async () => {
    localStorage.setItem("vetnear:pets", JSON.stringify([{
      id: "pet-1", name: "Мурчик", animalType: "cat", sex: "male", allergies: "пеніцилін",
      createdAt: "2026-01-01", updatedAt: "2026-01-01",
    }]));
    const release = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn().mockResolvedValue({ release });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const view = await mount(createElement(VetViewPage));
    await act(async () => { await Promise.resolve(); });
    expect(view.container.querySelector("h1")?.textContent).toBe("Мурчик");
    expect(view.container.textContent).toContain("пеніцилін");
    expect(view.container.textContent).toContain("Останнє щеплення");
    expect(view.container.textContent).toContain("не вказано");
    expect(request).toHaveBeenCalledWith("screen");
    expect(view.container.textContent).toContain("Екран не згасне");
    expect(view.container.querySelector("nav")).toBeNull();
    const copy = [...view.container.querySelectorAll("button")].find((b) => b.textContent === "Скопіювати")!;
    await act(async () => { copy.click(); });
    expect(writeText.mock.calls[0][0]).toContain("Алергії: пеніцилін");
    expect(view.container.textContent).toContain("Скопійовано");
    await view.unmount();
    expect(release).toHaveBeenCalled();
    Reflect.deleteProperty(navigator, "wakeLock");
    Reflect.deleteProperty(navigator, "clipboard");
  });

  it("says plainly when the card is not on this device", async () => {
    const view = await mount(createElement(VetViewPage));
    expect(view.container.textContent).toContain("Медкартку не знайдено на цьому пристрої.");
    await view.unmount();
  });
});
