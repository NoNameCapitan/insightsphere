// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearDirectoryBookmark, directoryBookmark, rememberDirectory } from "@/lib/geo/directoryReturn";

afterEach(() => { clearDirectoryBookmark(); vi.useRealTimers(); });
describe("atlas return context", () => {
  it("preserves a map selection, filters and scroll without crossing branches", () => {
    rememberDirectory("vet-1", new URL("https://example.org/nearby?district=obolonskyi&latitude=50.42&petId=private&token=bad&view=map#shelter"), 128);
    expect(directoryBookmark("vet-2")).toBeNull();
    expect(directoryBookmark("vet-1")).toMatchObject({ href: "/nearby?district=obolonskyi&view=map&place=vet-1", y: 128 });
    clearDirectoryBookmark();
    expect(directoryBookmark("vet-1")).toBeNull();
  });
  it("drops expired, corrupt or external return targets", () => {
    vi.useFakeTimers();
    rememberDirectory("vet-1", new URL("https://example.org/nearby"), 42);
    vi.advanceTimersByTime(31 * 60_000);
    expect(directoryBookmark("vet-1")).toBeNull();
    for (const target of ["//outside.invalid", "/nearby/../../admin", "javascript:alert(1)"]) {
      sessionStorage.setItem("vetnear:atlas-return-v1", JSON.stringify({ place: "vet-1", href: target, y: 0, at: Date.now() }));
      expect(directoryBookmark("vet-1")).toBeNull();
    }
  });
});
