// Server side: fetch one city's open-map records from the Overpass API (1.60).
import { OSM_ENDPOINTS, type OsmElement } from "./osm";

/** Longest a reader waits for the open map before the page says it is unavailable. */
const DEADLINE_MS = 20_000;
/** Head start each Overpass server gets before the next one is asked as well. */
const HEDGE_MS = 4_000;

/**
 * Ask the Overpass servers in turn without waiting long on a slow one: after a
 * short head start the next server is asked too, a server that fails hands over
 * at once, and the first good answer wins (the others are cancelled). On a
 * good day that is a second or two; at worst the reader learns in ~20 s.
 */
export async function fromOverpass(query: string): Promise<OsmElement[]> {
  const deadline = AbortSignal.timeout(DEADLINE_MS);
  const controllers = OSM_ENDPOINTS.map(() => new AbortController());
  const ask = async (i: number): Promise<OsmElement[]> => {
    const endpoint = OSM_ENDPOINTS[i];
    const response = await fetch(`${endpoint}?data=${encodeURIComponent(query)}`, {
      headers: { "User-Agent": "Poruch/1.60 (pet help directory for Ukraine)", Accept: "application/json" },
      signal: AbortSignal.any([controllers[i].signal, deadline]),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`${endpoint}: ${response.status}`);
    const json = (await response.json()) as { elements?: OsmElement[] };
    if (!Array.isArray(json.elements)) throw new Error(`${endpoint}: no elements`);
    return json.elements;
  };
  return new Promise((resolve, reject) => {
    let started = 0, failed = 0, done = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = () => { done = true; timers.forEach(clearTimeout); controllers.forEach((c) => c.abort()); };
    const next = () => {
      if (done || started >= OSM_ENDPOINTS.length) return;
      const i = started++;
      ask(i).then(
        (elements) => { if (done) return; finish(); resolve(elements); },
        (error: unknown) => {
          if (done) return;
          failed += 1;
          if (failed === OSM_ENDPOINTS.length) { finish(); reject(error); } else next();
        },
      );
      timers.push(setTimeout(next, HEDGE_MS));
    };
    next();
  });
}
