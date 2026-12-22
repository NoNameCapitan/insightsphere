import { describe, expect, it } from "vitest";
import { siteUrl } from "@/lib/seo";

describe("siteUrl", () => {
  it("prefers the explicit address and drops a trailing slash", () => {
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: "https://vetnir.test/", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe("https://vetnir.test");
  });
  it("uses the Vercel production domain when nothing is set", () => {
    expect(siteUrl({ NEXT_PUBLIC_SITE_URL: " ", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe("https://x.vercel.app");
  });
  it("falls back to the placeholder only locally", () => {
    expect(siteUrl({})).toBe("https://vetnear.example.com");
  });
});
