import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import { recordEvidence, recordedDay, supportsPublicRoute } from "@/lib/data/recordEvidence";
import { RecordEvidenceLine } from "@/components/RecordEvidenceLine";
import { PlaceCard } from "@/components/PlaceCard";
import { PlaceCardStatic } from "@/components/PlaceCardStatic";
import { PlaceActions } from "@/components/PlaceActions";
import { makePlace } from "./fixtures";

const now = new Date("2026-12-02T12:00:00Z");
const source = makePlace({ sourceLabel: "Офіційний сайт", lastVerifiedAt: "2026-12-01" });
describe("public record evidence", () => {
  it("does not confuse official source, attributed call and a paid partnership", () => {
    expect(recordEvidence(source, now)).toMatchObject({ state:"verified", label:"Звірено з джерелом", checked:"01.12.2026" });
    expect(recordEvidence({...source, phoneConfirmedAt:"2026-12-01", phoneConfirmedBy:"staff"},now).label).toBe("Звірено телефоном");
    expect(recordEvidence({...source, dataSource:"partner_submitted", verificationStatus:"unverified", lastVerifiedAt:null, tier:"verified"},now)).toMatchObject({state:"reported",checked:null});
    expect(recordEvidence({...source, dataSource:"manual_unverified", verificationStatus:"unverified", lastVerifiedAt:null, tier:"promoted"},now).state).toBe("unverified");
  });
  it("never turns a desk check, updatedAt, or malformed/future date into whole-record verification", () => {
    const check = { checkedAt:"2026-12-01", outcome:"confirmed" as const,note:"Адресу звірено" };
    for(const d of [undefined, "2026-02-31", "2026-12-03", "2026-12-01oops", "2026-12-02T21:00:00Z"]) {
      expect(recordEvidence({...source,lastVerifiedAt:d,openSourceCheck:check},now)).toMatchObject({state:"unverified",isoDay:null});
    }
    expect(recordedDay("2026-12-02",new Date("2026-12-01T22:01:00Z"))).toBe("2026-12-02");
  });
  it("shows historical dates even when a check is due or stale", () => {
    expect(recordEvidence({...source,lastVerifiedAt:"2026-08-01"},now)).toMatchObject({state:"due",checked:"01.08.2026"});
    expect(recordEvidence({...source,lastVerifiedAt:"2026-03-01"},now)).toMatchObject({state:"outdated",checked:"01.03.2026"});
  });
  it("distinguishes missing whole-card verification from a visible desk-check date in HTML", () => {
    const p = { ...source, lastVerifiedAt:null, openSourceCheck:{checkedAt:"2025-06-01",outcome:"confirmed" as const,note:"За джерелом"} };
    const text = renderToStaticMarkup(createElement(RecordEvidenceLine,{place:p}));
    expect(text).not.toContain("<details"); expect(text).toContain("Дати перевірки картки немає");
    expect(text).toContain("Адресу звірено з джерелом"); expect(text).toContain("01.06.2025");
  });
  it("withholds routes only for actually contradicted addresses, keeps phone reachable on all three surfaces", () => {
    const p = {...source,openSourceCheck:{checkedAt:"2026-01-01",outcome:"not_found" as const,note:"В офіційному списку немає"}};
    expect(supportsPublicRoute(source)).toBe(true);
    expect(supportsPublicRoute({...p, openSourceCheck:{...p.openSourceCheck, outcome:"unconfirmed"}})).toBe(true);
    expect(supportsPublicRoute(p)).toBe(false);
    for(const element of [createElement(PlaceCard,{place:{...p,distanceMeters:43}}),createElement(PlaceCardStatic,{place:p}),createElement(PlaceActions,{place:p})]) {
      const html=renderToStaticMarkup(element); expect(html).not.toContain("google.com/maps/dir"); expect(html).toContain("tel:"+p.phone);
    }
  });
});
