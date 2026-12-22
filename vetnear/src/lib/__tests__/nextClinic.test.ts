import { describe, expect, it } from "vitest";
import { PLACES } from "@/lib/data/places";
import { type CallEntry } from "@/lib/calls/log";
import { followUpCall } from "@/lib/calls/nextClinic";
import type { Place } from "@/lib/types";

const now = new Date("2026-12-12T12:00:00Z");
const a: Place = { ...PLACES.find(p => p.category === "veterinary_clinic" && p.verificationStatus === "source_checked")!,
  id:"a", phone:"+380671234567", sourceLabel:"Сайт", lastVerifiedAt:"2026-12-10",
  openSourceCheck:undefined, workingHours:[], isOpen24_7:false, reportedHours24:false, alertPolicy:undefined };
const b = { ...a, id:"b", phone:"+380441222333" };
const entry: CallEntry = { id:"1", placeId:a.id, name:a.name, phone:a.phone!, at:now.toISOString(), outcome:"no_answer" };
const choose = (...places: Place[]) => followUpCall([entry],[a,...places],null,now)?.next;

describe("urgent follow-up", () => {
  it("keeps the current order and avoids a shared switchboard", () => {
    expect(choose({...b,id:"copy",phone:"067 123-45-67"},b,{...b,id:"c",phone:"+380991234567",tier:"promoted"})).toBe(b);
  });
  it("does not follow a mere tap, a referral or an accepted call", () => {
    for (const outcome of [undefined,"accepted","referred"] as const)
      expect(followUpCall([entry,{...entry,outcome}],[a,b],null,now)).toBeNull();
    expect(followUpCall([{...entry,outcome:"declined"}],[a,b],null,now)?.next).toBe(b);
  });
  it("never escapes the result set or invents a destination", () => {
    expect(followUpCall([entry],[b],null,now)).toBeNull();
    expect(followUpCall([entry],[a],null,now)).toEqual({last:entry,next:undefined});
  });
  it("excludes unverifiable, contradicted and stale entries", () => {
    for (const change of [{lastVerifiedAt:"2020-01-01"},{lastVerifiedAt:"2030-01-01"},
      {dataSource:"demo"},{phone:"1234"},{verificationStatus:"rejected"},{category:"pet_store"},
      {latitude:NaN},{openSourceCheck:{ checkedAt:"2026-12-10",outcome:"not_found",note:""}}] as Array<Partial<Place>>)
      expect(choose({...b,...change})).toBeUndefined();
  });
  it("skips known closures, including red alerts for affected municipal branches", () => {
    const workingHours = Array.from({length:7},(_,day)=>({day,open:"07:00",close:"10:00"}));
    expect(choose({...b,workingHours})).toBeUndefined();
    const red = {state:"active",checkedAt:new Date().toISOString(),level:"red",sourceUrl:""} as const;
    expect(followUpCall([entry],[a,{...b,alertPolicy:"municipal_severity_based"}],red,now)?.next).toBeUndefined();
  });
});
