// Fetch one city's open-map records from the Overpass API (1.60).
//
// Two callers share this: the reader's own browser, which asks first (1.60.2),
// and the server route, its fallback. On 3 December 2026 the public Overpass
// servers refused our hosting's cloud addresses (overpass-api.de dropped the
// connection, two mirrors answered with a web page), while a reader's own
// connection is the one overpass-turbo users rely on every day.
import { OSM_ENDPOINTS, type OsmElement } from "./osm";

/** Longest a reader waits for the open map before the page says it is unavailable. */
const DEADLINE_MS = 20_000;
/** Head start each Overpass server gets before the next one is asked as well. */
const HEDGE_MS = 4_000;
/** Sent by the server only; a browser sets its own, and a custom one would need a CORS preflight. */
const USER_AGENT = "Poruch/1.60 (pet help directory for Ukraine)";

/**
 * Every server failed. `reasons` says why, one entry per server, as
 * "host: status" — an HTTP status, `timeout`, `network` (with the system's
 * error code when there is one), `bad_answer` (with the content type that came
 * instead of JSON) or `runtime_error`. Nothing about the reader is in it.
 */
export class OverpassUnavailable extends Error {
  readonly reasons: string[];
  constructor(reasons: string[]) {
    super(`open map unavailable (${reasons.join(", ")})`);
    this.name = "OverpassUnavailable";
    this.reasons = reasons;
  }
}

export interface OverpassOptions {
  /** The reader's browser asks, not our server: no User-Agent header. */
  fromBrowser?: boolean;
  /** Cancels everything, e.g. when the reader picks another city. */
  signal?: AbortSignal;
  deadlineMs?: number;
}

// AbortSignal.any / .timeout are missing in some phones' browsers still in use (Safari before 17.4).
function anySignal(signals: AbortSignal[]): AbortSignal {
  if (typeof AbortSignal.any === "function") return AbortSignal.any(signals);
  const controller = new AbortController();
  for (const s of signals) {
    if (s.aborted) { controller.abort(s.reason); break; }
    s.addEventListener("abort", () => controller.abort(s.reason), { once: true });
  }
  return controller.signal;
}

function timeoutSignal(ms: number): { signal: AbortSignal; clear: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException("deadline", "TimeoutError")), ms);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

/** Overpass reports a query it had to stop as a 200 with a remark: that is not "no places here". */
const STOPPED = /runtime error|timed out|out of memory|rate_limited/i;

/**
 * Ask the Overpass servers in turn without waiting long on a slow one: after a
 * short head start the next server is asked too, a server that fails hands over
 * at once, and the first good answer wins (the others are cancelled). On a
 * good day that is a second or two; at worst the reader learns in ~20 s.
 */
export async function fromOverpass(query: string, options: OverpassOptions = {}): Promise<OsmElement[]> {
  const deadline = timeoutSignal(options.deadlineMs ?? DEADLINE_MS);
  const controllers = OSM_ENDPOINTS.map(() => new AbortController());
  const reasons = OSM_ENDPOINTS.map((endpoint) => `${new URL(endpoint).host}: not_asked`);
  const outer = [deadline.signal, ...(options.signal ? [options.signal] : [])];

  const ask = async (i: number): Promise<OsmElement[]> => {
    const endpoint = OSM_ENDPOINTS[i];
    const host = new URL(endpoint).host;
    const late = () => (deadline.signal.aborted ? "timeout" : null);
    let response: Response;
    try {
      // POST with a form body, as Overpass recommends; both headers are CORS-safelisted.
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
          ...(options.fromBrowser ? {} : { "User-Agent": USER_AGENT }),
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: anySignal([controllers[i].signal, ...outer]),
        cache: "no-store",
      });
    } catch (error) {
      const code = (error as { cause?: { code?: unknown } } | null)?.cause?.code;
      throw new Error(`${host}: ${late() ?? (typeof code === "string" && /^[A-Z0-9_]{2,40}$/.test(code) ? `network ${code}` : "network")}`);
    }
    if (!response.ok) throw new Error(`${host}: ${response.status}`);
    let json: { elements?: unknown; remark?: unknown };
    try {
      json = (await response.json()) as typeof json;
    } catch {
      const type = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      throw new Error(`${host}: ${late() ?? (/^[a-z]+\/[a-z0-9.+-]{1,40}$/.test(type) ? `bad_answer ${type}` : "bad_answer")}`);
    }
    if (typeof json.remark === "string" && STOPPED.test(json.remark)) throw new Error(`${host}: runtime_error`);
    if (!Array.isArray(json.elements)) throw new Error(`${host}: bad_answer`);
    return json.elements as OsmElement[];
  };

  return new Promise((resolve, reject) => {
    let started = 0, failed = 0, done = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = () => {
      done = true;
      deadline.clear();
      timers.forEach(clearTimeout);
      controllers.forEach((c) => c.abort());
    };
    const next = () => {
      if (done || started >= OSM_ENDPOINTS.length) return;
      const i = started++;
      const hedge = setTimeout(next, HEDGE_MS);
      timers.push(hedge);
      ask(i).then(
        (elements) => { if (done) return; finish(); resolve(elements); },
        (error: unknown) => {
          if (done) return;
          reasons[i] = error instanceof Error ? error.message : `${new URL(OSM_ENDPOINTS[i]).host}: network`;
          failed += 1;
          clearTimeout(hedge); // its head start is over: the next server is asked right now instead
          if (failed === OSM_ENDPOINTS.length || options.signal?.aborted) { finish(); reject(new OverpassUnavailable(reasons)); }
          else next();
        },
      );
    };
    if (options.signal?.aborted) { finish(); reject(new OverpassUnavailable(reasons)); return; }
    next();
  });
}
