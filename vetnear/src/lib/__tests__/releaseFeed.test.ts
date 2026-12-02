// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { PLACES } from "@/lib/data/places";
import { __setPublishedLayer, getPlaces } from "@/lib/store";

afterEach(() => { localStorage.clear(); __setPublishedLayer([]); });
it("an old catalogue or locally approved change cannot reinstate a rating, hours or replaced contact in the guest feed", () => {
  const p = PLACES[0];
  const old = { ...p, name:"Старі локальні дані", rating:4.9, isOpen24_7:true, phone:"+380000000000" };
  localStorage.setItem("vetnear:places", JSON.stringify([old]));
  localStorage.setItem("vetnear:submissions", JSON.stringify([{...old, status:"approved"}]));
  expect(getPlaces().find(x => x.id === p.id)).toEqual(p);
  expect(getPlaces().length).toEqual(PLACES.length);
  expect(localStorage.getItem("vetnear:places")).not.toBeNull(); // no user data deletion
  __setPublishedLayer([{...p, id:"server-filiya", slug:"server-filiya"}]);
  expect(getPlaces().some(x => x.id === "server-filiya")).toBe(true);
});
