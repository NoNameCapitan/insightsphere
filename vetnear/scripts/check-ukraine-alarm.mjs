const endpoint = "https://api.ukrainealarm.com/api/v3/alerts";
const token = process.env.UKRAINE_ALARM_API_TOKEN?.trim();

if (!token) {
  console.error("UKRAINE_ALARM_API_TOKEN is not configured.");
  process.exitCode = 1;
} else {
  try {
    const response = await fetch(endpoint, {
      headers: { Accept: "application/json", Authorization: token },
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      throw new Error(`UkraineAlarm returned HTTP ${response.status}`);
    }

    const payload = await response.json();
    const records = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.states)
        ? payload.states
        : Array.isArray(payload?.alerts)
          ? payload.alerts
          : [];
    const kyiv = records.find((record) => {
      const name = String(record?.regionName ?? record?.regionEngName ?? record?.name ?? "").trim().toLowerCase();
      return /^(?:(?:м\.\s*|місто\s+)?київ|kyiv(?: city)?)$/u.test(name);
    });

    if (!kyiv) throw new Error("The response has no separate Kyiv city record");

    if (!Array.isArray(kyiv.activeAlerts)) throw new Error("Kyiv activeAlerts is missing or malformed");
    // Connectivity/schema smoke check only. The application classifies alert
    // type and freshness; this diagnostic must not publish its own all-clear.
    console.log(JSON.stringify({
      ok: true,
      region: "Kyiv city",
      upstreamReachable: true,
      checkedAt: new Date().toISOString(),
    }, null, 2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : "UkraineAlarm check failed");
    process.exitCode = 1;
  }
}
