// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readSelectedCity, saveSelectedCity } from "@/lib/cities/selection";

beforeEach(() => localStorage.clear());

describe("chosen city (kept on this device)", () => {
  it("remembers a known city and tells the page", () => {
    const heard = vi.fn();
    window.addEventListener("poruch:city", heard);
    saveSelectedCity("brovary");
    expect(readSelectedCity()?.name).toBe("Бровари");
    expect(heard).toHaveBeenCalledTimes(1);
    expect((heard.mock.calls[0][0] as CustomEvent<string>).detail).toBe("brovary");
    window.removeEventListener("poruch:city", heard);
  });

  it("ignores an unknown city and a tampered value", () => {
    saveSelectedCity("atlantis");
    expect(readSelectedCity()).toBeUndefined();
    localStorage.setItem("poruch-city", "<script>");
    expect(readSelectedCity()).toBeUndefined();
  });

  it("does not ask for the position or send anything when a city is chosen", () => {
    const geolocation = { getCurrentPosition: vi.fn() };
    Object.defineProperty(navigator, "geolocation", { value: geolocation, configurable: true });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("{}"));
    saveSelectedCity("kyiv");
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
