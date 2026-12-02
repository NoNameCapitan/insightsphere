// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { PetCallPocket } from "@/components/PetCallPocket";
import { makePet } from "./fixtures";

describe("on-demand local call pocket", () => {
  it("only reveals private notes when opened, makes no request and does not navigate away", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const node = document.createElement("div");
    const root = createRoot(node);
    const pet = makePet({ name: "Кузя", emergencyNote: "Боїться переноски" });
    try {
      await act(async () => { root.render(createElement(PetCallPocket, { pet })); });
      const details = node.querySelector("details")!;
      expect(details.textContent).not.toContain(pet.name);
      expect(details.textContent).not.toContain(pet.emergencyNote);
      await act(async () => { details.open = true; details.dispatchEvent(new Event("toggle")); });
      expect(details.textContent).toContain(pet.emergencyNote);
      expect(node.querySelector("a")?.getAttribute("href")).toBe("/my-pets/pet-1");
      expect(fetcher).not.toHaveBeenCalled();
      await act(async () => { details.open = false; details.dispatchEvent(new Event("toggle")); });
      expect(details.textContent).not.toContain(pet.name);
    } finally {
      await act(async () => { root.unmount(); });
      vi.unstubAllGlobals();
    }
  });
});
