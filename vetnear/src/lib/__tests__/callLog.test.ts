// The night call log: device-only, honest about what a note means, and never
// connected to how places are verified or ranked.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CALL_WINDOW_MS, OUTCOME_LABEL, addCall, lastCallTo, nextToTry, parseLog, setOutcome, stillToTry } from "@/lib/calls/log";

const NOW = Date.parse("2026-12-02T01:30:00Z");
const call = (placeId: string) => ({ placeId, name: placeId, phone: "+380441234567" });

describe("night call log", () => {
  it("keeps only well-formed calls from the last 12 hours", () => {
    const log = parseLog([
      { id: "a", placeId: "p1", name: "A", phone: "1", at: new Date(NOW - 60_000).toISOString(), outcome: "no_answer" },
      { id: "b", placeId: "p2", at: new Date(NOW - CALL_WINDOW_MS - 1).toISOString() },
      { id: "c", placeId: "p3", at: "not a date" },
      { id: "d", placeId: "p4", at: new Date(NOW).toISOString(), outcome: "verified_open" },
      "junk", null, { placeId: "p5" },
    ], NOW);
    expect(log.map((e) => [e.placeId, e.outcome])).toEqual([["p1", "no_answer"], ["p4", undefined]]);
    expect(parseLog({ not: "an array" }, NOW)).toEqual([]);
  });

  it("records a call, then the person's own note about it", () => {
    let { log, entry } = addCall([], call("p1"), NOW);
    expect(lastCallTo(log, "p1")?.id).toBe(entry.id);
    expect(stillToTry(log, "p1")).toBe(true);
    log = setOutcome(log, entry.id, "declined");
    expect(lastCallTo(log, "p1")?.outcome).toBe("declined");
    expect(stillToTry(log, "p1")).toBe(false);
  });

  it("suggests the next clinic in the list's own order, only after a call did not work out", () => {
    const places = [{ id: "p1", phone: "1" }, { id: "p2", phone: null }, { id: "p3", phone: "3" }, { id: "p4", phone: "4" }];
    let { log, entry } = addCall([], call("p1"), NOW);
    expect(nextToTry(log, places)).toBeUndefined(); // no note yet: nothing to suggest
    log = setOutcome(log, entry.id, "no_answer");
    expect(nextToTry(log, places)?.id).toBe("p3"); // p2 has no phone; order unchanged
    ({ log, entry } = addCall(log, call("p3"), NOW + 1000));
    expect(nextToTry(log, places)?.id).toBe("p4");
  });

  it("never words a note as a confirmation", () => {
    expect(OUTCOME_LABEL.accepted).toBe("кажуть, приймуть");
    expect(OUTCOME_LABEL.no_answer).not.toMatch(/відмов/);
    for (const label of Object.values(OUTCOME_LABEL)) expect(label).not.toMatch(/підтвердж|перевір/i);
  });

  it("stays on the device: no network, and nothing in data, verification or the API reads it", () => {
    const source = readFileSync(join(process.cwd(), "src/lib/calls/log.ts"), "utf8");
    expect(source).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|track\(/);
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? walk(path) : [path];
    });
    for (const file of [...walk("src/lib/data"), ...walk("src/app/api"), ...walk("src/lib/places")]) {
      expect(readFileSync(file, "utf8"), file).not.toContain("calls/log");
    }
  });

  it("every clinic phone link is tagged for the log", () => {
    for (const file of ["src/components/PlaceCard.tsx", "src/components/PlaceActions.tsx", "src/components/YourClinics.tsx", "src/components/OfflineYourPlaces.tsx", "src/components/PlaceCardStatic.tsx", "src/components/UrgentGuestContacts.tsx", "src/components/CallTicket.tsx", "src/components/UrgentRecord.tsx"]) {
      const source = readFileSync(join(process.cwd(), file), "utf8");
      const tel = source.match(/href=\{`tel:/g)?.length ?? 0;
      const tagged = source.match(/data-call-place=/g)?.length ?? 0;
      expect(tagged, file).toBe(tel);
    }
  });
});
