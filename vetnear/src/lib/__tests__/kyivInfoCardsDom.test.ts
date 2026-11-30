// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { KyivInfoCards } from "@/components/KyivInfoCards";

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
