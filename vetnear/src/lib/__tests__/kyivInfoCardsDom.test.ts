// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { CalendarArchive, KyivInfoCards } from "@/components/KyivInfoCards";

it("removes the finished show and features the next one in an open tab at Kyiv midnight", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-28T21:59:59Z"));
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    const component = createElement(KyivInfoCards, { compact: true });
    expect(renderToString(component)).not.toContain("Виставка цвергпінчерів"); // cached static shell
    await act(async () => { root.render(component); });
    expect(container.textContent).toContain("Виставка цвергпінчерів");
    await act(async () => { vi.advanceTimersByTime(1_000); });
    expect(container.textContent).not.toContain("Виставка цвергпінчерів");
    expect(container.textContent).toContain("Виставка лабрадорів-ретриверів");
    vi.setSystemTime(new Date("2026-12-01T08:00:00Z"));
    await act(async () => { window.dispatchEvent(new Event("pageshow")); });
    expect(container.textContent).not.toContain("Виставка");
  } finally {
    await act(async () => { root.unmount(); });
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it("archives expired announcements without a booking CTA; sharing is explicit and contains only the organizer link", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-02T10:00:00Z"));
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  const share = vi.fn().mockResolvedValue(undefined);
  const prior = Object.getOwnPropertyDescriptor(navigator, "share");
  Object.defineProperty(navigator, "share", {configurable: true, value: share});
  try {
    await act(async () => {root.render(createElement("main", null, createElement(KyivInfoCards), createElement(CalendarArchive)));});
    const archived = container.querySelector("#kyiv-miniature-pinscher-show")!;
    expect(archived.textContent).toContain("Дата оголошення минула");
    expect(archived.textContent).not.toContain("Уточнити місце й час");
    expect(archived.closest("details")?.open).toBe(false);
    const live = container.querySelector("#happy-paw-warmth")!;
    expect(share).not.toHaveBeenCalled();
    const button = live.querySelector("button")!;
    await act(async () => {button.click();});
    expect(share).toHaveBeenCalledOnce();
    expect(share.mock.calls[0][0].url).toBe("https://happypaw.ua/ua/news/one/38955");
    expect(Object.keys(share.mock.calls[0][0]).sort()).toEqual(["text", "title", "url"]);
  } finally {
    if (prior) Object.defineProperty(navigator, "share", prior);
    else Reflect.deleteProperty(navigator, "share");
    await act(async () => {root.unmount();});
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
