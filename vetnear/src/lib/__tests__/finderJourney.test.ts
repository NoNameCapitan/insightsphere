// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LostPosterClient } from "@/components/LostPosterClient";
import { PassportView } from "@/components/sharing/PassportView";
import { ShareRow } from "@/components/ShareRow";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("pet=owner-pet") }));
let root: Root; let host: HTMLDivElement;
beforeEach(() => { vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); host = document.createElement("div"); root = createRoot(host); });
afterEach(async () => { await act(async () => root.unmount()); vi.unstubAllGlobals(); Reflect.deleteProperty(navigator,"share"); });
const button = (name:string) => [...host.querySelectorAll("button")].find(b=>b.textContent===name)!;
it("reads only an already-public passport after consent; removes its code on changing mode", async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify({enabled:true,slug:"abcd1234abcd1234"})));
  vi.stubGlobal("fetch", fetcher);
  await act(async () => root.render(createElement(LostPosterClient)));
  expect(fetcher).not.toHaveBeenCalled();
  expect(host.querySelectorAll("[data-print-sheet] li")).toHaveLength(8);
  await act(async () => button("Додати QR активного паспорта").click());
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher).toHaveBeenCalledWith("/api/pets/owner-pet/passport",{cache:"no-store",credentials:"same-origin"});
  // Reading the response body can take more than one tick on a busy machine: wait for the render, not a fixed count.
  await vi.waitFor(() => expect(host.querySelector("pre")?.textContent).toContain("/p/abcd1234abcd1234"));
  expect(host.querySelector('svg[aria-label="QR публічного паспорта"]')).not.toBeNull();
  await act(async () => button("Знайшли").click());
  expect(host.querySelector("pre")?.textContent).not.toContain("/p/");
  expect(host.querySelector('svg[aria-label="QR публічного паспорта"]')).toBeNull();
});
it("never prints an inactive or malformed passport and keeps the eight printed contacts", async () => {
  vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify({enabled:false,slug:"abcd1234abcd1234"}))));
  await act(async () => root.render(createElement(LostPosterClient)));
  await act(async () => button("Додати QR активного паспорта").click());
  await vi.waitFor(() => expect(host.textContent).toContain("Активний паспорт не підтверджено"));
  expect(host.querySelector("pre")?.textContent).not.toContain("/p/"); expect(host.querySelectorAll("[data-print-sheet] li")).toHaveLength(8);
});
it("puts the published phone before private-disclosure actions; no duplicate or invented contacts", async () => {
  await act(async () => root.render(createElement(PassportView,{snapshot:{name:"Кіт",phone:"+380671234567",marks:"пляма"},openFound:true})));
  const calls=host.querySelectorAll('a[href^="tel:"]');
  expect(calls).toHaveLength(1); expect(calls[0].closest("details")).toBeNull();
  expect(calls[0].compareDocumentPosition(host.querySelector("dl")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await act(async () => root.render(createElement(PassportView,{snapshot:{name:"Кіт"},openFound:true})));
  expect(host.querySelector('a[href^="tel:"]')).toBeNull(); expect(host.querySelector("details")?.open).toBe(true);
});
it("sends the prepared notice text only after an explicit action", async () => {
  const share=vi.fn(async () => {}); Object.defineProperty(navigator,"share",{value:share,configurable:true});
  const text="Загубився кіт, Поділ. Контакт: +380 67 123 45 67.";
  await act(async () => root.render(createElement(ShareRow,{text})));
  expect(share).not.toHaveBeenCalled(); await act(async () => button("Поділитися оголошенням").click());
  expect(share).toHaveBeenCalledWith({text});
});
