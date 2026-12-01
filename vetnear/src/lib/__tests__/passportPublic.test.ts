// The public passport page: what a stranger can ever see, how the page reads
// the database, and the QR code drawn for it.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildSnapshot, DEFAULT_SETTINGS, parseSnapshot } from "@/lib/pets/passport";
import { qrMatrix, qrPath, qrSvg } from "@/lib/pets/qr";
import type { PetProfile } from "@/lib/types";

vi.mock("server-only", () => ({}));
const rpc = vi.fn();
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc }) }));

const PET: PetProfile = {
  id: "pet-barni1", name: "Барні", animalType: "dog", breed: "Лабрадор", microchipNumber: "804098100123456",
  allergies: "пеніцилін", importantNotes: "живе на Подолі, вул. Хорива 5", emergencyNote: "реакція на анестезію",
  vaccinations: [{ id: "v1", date: "2026-01-01", name: "Сказ", createdAt: "" }], createdAt: "", updatedAt: "",
};
const PRIVATE = /804098|пеніцилін|Хорива|анестезі|Сказ/;

const html = async (snapshot: ReturnType<typeof parseSnapshot>) => {
  const { PassportView } = await import("@/components/sharing/PassportView");
  return renderToStaticMarkup(createElement(PassportView, { snapshot: snapshot! }));
};

describe("public passport view", () => {
  it("shows the chosen fields and none of the private card", async () => {
    const page = await html(buildSnapshot(PET, { ...DEFAULT_SETTINGS, marks: "біла пляма на грудях" }));
    expect(page).toContain("Барні");
    expect(page).toContain("Лабрадор");
    expect(page).toContain("біла пляма на грудях");
    expect(page).toContain("Мікрочип");
    expect(page).not.toMatch(PRIVATE);
  });

  it("even a tampered snapshot cannot carry extra fields onto the page", async () => {
    const page = await html(parseSnapshot({ name: "Барні", microchipNumber: "804098100123456", allergies: "пеніцилін", address: "вул. Хорива 5" }));
    expect(page).toContain("Барні");
    expect(page).not.toMatch(PRIVATE);
  });

  it("«Я знайшов» offers the owner's contact only when the owner published it", async () => {
    const withContact = await html(buildSnapshot(PET, { ...DEFAULT_SETTINGS, fields: { ...DEFAULT_SETTINGS.fields, contact: true }, phone: "067 123 45 67", telegram: "@barni_home" }));
    expect(withContact).toContain('href="tel:+380671234567"');
    expect(withContact).toContain('href="https://t.me/barni_home"');
    const without = await html(buildSnapshot(PET, { ...DEFAULT_SETTINGS, phone: "+380671234567" }));
    expect(without).not.toContain("tel:");
    expect(without).toContain("pets.kyivcity.gov.ua/lost-animals/found");
    expect(without).toContain('href="/lost-found"');
  });
});

describe("public passport loader", () => {
  beforeEach(() => {
    rpc.mockReset();
    process.env.SUPABASE_URL = "https://db.example";
    process.env.SUPABASE_ANON_KEY = "anon-key";
  });

  it("asks the database only for well-formed slugs, through public_passport()", async () => {
    const { loadPublicPassport } = await import("@/lib/server/publicPassport");
    expect(await loadPublicPassport("../etc", "1.1.1.1")).toEqual({ kind: "off" });
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValueOnce({ data: { snapshot: { name: "Барні", microchipNumber: "804098100123456" }, updatedAt: "2026-12-01" }, error: null });
    const result = await loadPublicPassport("abcdefgh12345678", "1.1.1.2");
    expect(rpc).toHaveBeenCalledWith("public_passport", { p_slug: "abcdefgh12345678" });
    expect(result).toEqual({ kind: "ok", snapshot: { name: "Барні" }, updatedAt: "2026-12-01" });
  });

  it("a switched-off passport or a database error shows nothing", async () => {
    const { loadPublicPassport } = await import("@/lib/server/publicPassport");
    rpc.mockResolvedValueOnce({ data: null, error: null });
    expect(await loadPublicPassport("abcdefgh12345678", "1.1.1.3")).toEqual({ kind: "off" });
    rpc.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await loadPublicPassport("abcdefgh12345678", "1.1.1.3")).toEqual({ kind: "unavailable" });
  });
});

describe("passport QR code", () => {
  it("encodes the link as a standard square code with finder patterns", async () => {
    const matrix = await qrMatrix("https://vetnear.example/p/abcdefgh12345678");
    expect(matrix.length).toBeGreaterThanOrEqual(21);
    expect((matrix.length - 17) % 4).toBe(0);
    expect(matrix.every((row) => row.length === matrix.length)).toBe(true);
    // Top-left finder: a dark 7×7 ring with a dark 3×3 centre.
    expect([0, 1, 2, 3, 4, 5, 6].every((i) => matrix[0][i] && matrix[6][i] && matrix[i][0] && matrix[i][6])).toBe(true);
    expect(matrix[1][1]).toBe(false);
    expect(matrix[3][3]).toBe(true);
  });

  it("draws dark runs as one path, inside a white quiet zone", () => {
    expect(qrPath([[true, true, false, true]], 4)).toBe("M4 4h2v1h-2zM7 4h1v1h-1z");
    const svg = qrSvg([[true]]);
    expect(svg).toContain('viewBox="0 0 9 9"');
    expect(svg).toContain('fill="#ffffff"');
  });
});
