// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GeoFallback } from "@/components/GeoFallback";

let host: HTMLDivElement;
let root: Root;
const resolved = vi.fn();

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  resolved.mockClear();
  await act(async () => { root.render(createElement(GeoFallback, { onResolved: resolved })); });
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  host.remove();
  vi.unstubAllGlobals();
});

async function search(address: string) {
  const input = host.querySelector("input")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, address);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => {
    host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
}

describe("manual origin", () => {
  it.each([[], [{ lat: "NaN", lon: "30.52" }], [{ lat: "48.85", lon: "2.35" }]])(
    "keeps the original location on empty, invalid or out-of-city results (%#)", async (...hits) => {
      vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(hits))));
      await search("невідома адреса");
      expect(resolved).not.toHaveBeenCalled();
      expect(host.querySelector('[role="status"]')?.textContent).toContain("Адресу не знайдено");
    },
  );

  it("retains the offline presets after a lookup failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw Error("offline"); }));
    await search("вул. Хрещатик");
    expect(resolved).not.toHaveBeenCalled();
    expect(host.querySelector('[role="status"]')?.textContent).toContain("Пошук адреси недоступний");
    const preset = Array.from(host.querySelectorAll("button")).find((b) => b.textContent?.includes("Поділ"))!;
    await act(async () => { preset.click(); });
    expect(resolved).toHaveBeenCalledWith({ latitude: 50.4659, longitude: 30.5167 });
  });

  it("uses the actual coordinates returned by a successful Kyiv lookup", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([{ lat: "50.44", lon: "30.52" }]))));
    await search("Хрещатик");
    expect(resolved).toHaveBeenCalledWith({ latitude: 50.44, longitude: 30.52 });
  });
});
