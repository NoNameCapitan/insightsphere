// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { PublicPlaceShare } from "@/components/PublicPlaceShare";

let root: Root; let host: HTMLDivElement;
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  history.replaceState(null, "", "/place/example?pet=private-note&lat=50#secret");
  host = document.createElement("div"); root = createRoot(host);
  await act(async () => root.render(createElement(PublicPlaceShare, {slug: "example", name: "Клініка"})));
});
afterEach(async () => {
  await act(async () => root.unmount());
  Reflect.deleteProperty(navigator, "share"); Reflect.deleteProperty(navigator, "clipboard");
  vi.unstubAllGlobals();
});
const click = () => act(async () => host.querySelector("button")!.click());
it("shares only the public canonical path after an explicit click", async () => {
  const share = vi.fn(async () => {}); Object.defineProperty(navigator, "share", {value:share, configurable:true});
  expect(share).not.toHaveBeenCalled(); await click();
  expect(share).toHaveBeenCalledWith({title:"Клініка · VetNear", url:location.origin+"/place/example"});
});
it("does not copy after a user cancellation", async () => {
  Object.defineProperty(navigator,"share",{configurable:true,value:async () => {throw new DOMException("Cancel","AbortError");}});
  const writeText=vi.fn(); Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText}});
  await click(); expect(writeText).not.toHaveBeenCalled(); expect(host.querySelector("input")).toBeNull();
});
it("provides a selectable link when native sharing and clipboard are unavailable", async () => {
  await click(); expect(host.querySelector("input")?.value).toBe(location.origin+"/place/example");
});
