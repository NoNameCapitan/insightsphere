// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { PlaceSend } from "@/components/PlaceSend";

const place = { id: "p1", slug: "example", name: "Клініка", phone: "+380441234567", address: "вул. Тестова, 1", city: "kyiv" };
let root: Root; let host: HTMLDivElement;
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  history.replaceState(null, "", "/place/example?pet=private-note&lat=50#secret");
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  await act(async () => root.render(createElement(PlaceSend, { place, publicSlug: "example", source: "page" })));
});
afterEach(async () => {
  await act(async () => root.unmount()); host.remove();
  Reflect.deleteProperty(navigator, "share"); Reflect.deleteProperty(navigator, "clipboard");
  vi.unstubAllGlobals(); vi.restoreAllMocks();
});
const button = (label: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes(label))!;
const click = (label: string) => act(async () => button(label).click());

it("sends the name, number, address and only the public canonical page, after an explicit tap", async () => {
  const share = vi.fn(async () => {}); Object.defineProperty(navigator, "share", { value: share, configurable: true });
  expect(share).not.toHaveBeenCalled();
  await click("Надіслати");
  expect(share).toHaveBeenCalledWith({
    title: "Клініка · Ветнір",
    text: "Клініка\n+380 44 123 45 67\nвул. Тестова, 1, Київ",
    url: location.origin + "/place/example",
  });
  expect(JSON.stringify(share.mock.calls)).not.toMatch(/pet|lat|secret/);
});

it("does nothing else after the person cancels the share sheet", async () => {
  Object.defineProperty(navigator, "share", { configurable: true, value: async () => { throw new DOMException("Cancel", "AbortError"); } });
  const writeText = vi.fn(); Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  await click("Надіслати");
  expect(writeText).not.toHaveBeenCalled();
  expect(host.textContent).not.toContain("Telegram");
});

it("without a share sheet offers Telegram, Viber and a copy with a manual fallback", async () => {
  await click("Надіслати");
  const telegram = host.querySelector<HTMLAnchorElement>('a[href^="https://t.me/share/url"]')!;
  expect(decodeURIComponent(telegram.href)).toContain(location.origin + "/place/example");
  expect(host.querySelector<HTMLAnchorElement>('a[href^="viber://forward"]')).not.toBeNull();
  await click("Скопіювати");
  expect(host.querySelector("textarea")?.value).toBe("Клініка\n+380 44 123 45 67\nвул. Тестова, 1, Київ\n" + location.origin + "/place/example");
});

it("saves the number as a contact file", async () => {
  let saved: Blob | null = null;
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn((blob: Blob) => { saved = blob; return "blob:test"; }), revokeObjectURL: vi.fn() }));
  const clicked = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await click("Зберегти номер");
  expect(clicked).toHaveBeenCalled();
  const card = await new Promise<string>((resolve) => {
    const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.readAsText(saved as unknown as Blob);
  });
  expect(card).toContain("TEL;TYPE=WORK,VOICE:+380441234567");
  expect(card).toContain("URL:" + location.origin + "/place/example");
  expect(host.textContent).toContain("Контакт збережено у файл");
});
