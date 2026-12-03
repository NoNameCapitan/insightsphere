// Read-only guest smoke. Run after "npm run build"; no production or credentials required.
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { setTimeout as pause } from "node:timers/promises";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

const release = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version.split(".").slice(0, 2).join(".");
// Inspect server markup, not strings from embedded Flight data. No browser
// scripts, CSS, location, network requests to linked sites or phone calls.
function guestChecks(path, html) {
  if (!["/", "/nearby?intent=urgent", "/offline"].includes(path)) return;
  const dom = new JSDOM(html);
  try {
    const doc = dom.window.document;
    doc.querySelectorAll("script,style,template,[hidden],[inert],[aria-hidden=true]").forEach(el => el.remove());
    if (path === "/") {
      assert.ok([...doc.querySelectorAll('main a[href="/nearby?intent=urgent"]')].some(a => /терміново/i.test(a.textContent)), "visible semantic direct urgent entry on home");
      return;
    }
    const main = doc.querySelector("main"); assert.ok(main, path + " main");
    const numbers = [...main.querySelectorAll('a[href^="tel:"]')];
    assert.ok(numbers.some(a => /^tel:\+?\d{9,15}$/.test(a.getAttribute("href").replace(/[ ().-]/g, "")) && !a.closest("details:not([open])")), path+" actionable clinic number without hydration or opening settings");
    assert.match(main.textContent, /що сказати клініці/i, path+" guest call aid in server HTML");
  } finally { dom.window.close(); }
}

const port = process.env.SMOKE_PORT || "46663";
assert.match(port, /^\d{2,5}$/);
const base = "http://127.0.0.1:" + port;
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" }, stdio: ["ignore", "pipe", "pipe"]
});
let ready = false;
child.stdout.on("data", b => { if (String(b).includes("Ready")) ready = true; });
child.stderr.on("data", b => process.stderr.write(b));
try {
  for (let i = 0; i < 100 && !ready && child.exitCode === null; i++) await pause(100);
  assert.ok(ready && child.exitCode === null, "Use an available SMOKE_PORT for the local server");
  for (const [path, status, expected] of [
    ["/",200,"Терміново до ветклініки"], ["/nearby",200,""], ["/nearby?intent=urgent",200,""],
    // 1.60: the city map prints its city list on the server; Kyiv's checked set ships with the page.
    ["/cities",200,"Список міст"], ["/nearby?city=irpin",200,""], ["/api/places/city/kyiv",404,""],
    ["/place/pukhnasti-spravy-desna-sky",200,"Поділитися закладом"],
    ["/for-partners",200,"Verified"], ["/add-place",200,"Знайдіть свою філію"],
    ["/add-place?branch=pukhnasti-spravy-desna-sky",200,"Ваша філія:"],
    ["/add-place?branch=no-such-public-branch",200,"Знайдіть свою філію"],
    ["/kyiv-updates",200,"Київ"], ["/offline",200,""], ["/sw.js",200,"poruch-v"+release],
    ["/place/unknown-vetnear-smoke-id",404,""],
  ]) {
    const r = await fetch(base+path, {signal:AbortSignal.timeout(15000)});
    assert.equal(r.status,status,path); const body = await r.text();
    assert.ok(body.includes(expected),path+" content"); guestChecks(path, body); console.log(r.status,path);
  }
} finally { child.kill("SIGTERM"); }
