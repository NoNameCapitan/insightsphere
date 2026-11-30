import type { KyivAlertLevel, KyivAlertStatus } from "@/lib/safety/types";

const OFFICIAL_ALERT_MAP = "https://map.ukrainealarm.com/";

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function recordsFrom(value: unknown): UnknownRecord[] {
  if (Array.isArray(value)) return value.filter(isRecord);
  if (!isRecord(value)) return [];
  for (const key of ["states", "regions", "data", "alerts"]) {
    const nested = value[key];
    if (Array.isArray(nested)) return nested.filter(isRecord);
  }
  return [value];
}

function isKyivCity(record: UnknownRecord): boolean {
  const name = String(record.regionName ?? record.regionEngName ?? record.name ?? "").trim().toLowerCase();
  return /^(?:(?:м\.\s*|місто\s+)?київ|kyiv(?: city)?)$/u.test(name);
}

function alertLevelFrom(record: UnknownRecord | undefined, parent: UnknownRecord): KyivAlertLevel {
  const labels = [
    record?.level,
    record?.severity,
    record?.alertLevel,
    record?.message,
    parent.level,
    parent.severity,
    parent.alertLevel,
    parent.message,
  ]
    .filter((value) => typeof value === "string")
    .map((value) => String(value).trim().toLowerCase());

  // Warnings about weapons are not a municipal severity classification.
  // Use only an explicit colour, not a prediction based on the threat.
  if (labels.some((v) => /^(?:red$|червон(?:а|ий)(?:\s|$))/u.test(v))) return "red";
  if (labels.some((v) => /^(?:yellow$|жовт(?:а|ий)(?:\s|$))/u.test(v))) return "yellow";
  return "unknown";
}

export function parseKyivAlertPayload(payload: unknown, checkedAt = new Date().toISOString()): KyivAlertStatus {
  const kyiv = recordsFrom(payload).find(isKyivCity);
  if (!kyiv) {
    return {
      state: "unavailable",
      checkedAt,
      sourceUrl: OFFICIAL_ALERT_MAP,
      message: "Офіційна відповідь не містить окремого статусу міста Києва.",
    };
  }

  if (!Array.isArray(kyiv.activeAlerts) || kyiv.activeAlerts.some((item) => !isRecord(item))) {
    return { state: "unavailable", checkedAt, sourceUrl: OFFICIAL_ALERT_MAP, message: "Некоректний перелік активних тривог для Києва." };
  }
  const alerts = kyiv.activeAlerts as UnknownRecord[];
  const airAlerts = alerts.filter((record) => {
    const type = String(record.type ?? record.alertType ?? "").trim().toUpperCase();
    if (type) return type === "AIR";
    // Named city alert messages without an API type (e.g. a colour supplied
    // with an explicit aerial warning); a bare object/colour is not enough.
    return /^(?:жовта|червона) (?:дронова|комбінована|ракетна|повітряна) (?:ракетна )?(?:загроза|небезпека)$/iu.test(String(record.message ?? "").trim());
  });
  if (alerts.length && !airAlerts.length) return {
    state: "unavailable", checkedAt, sourceUrl: OFFICIAL_ALERT_MAP,
    message: "Повітряний характер загрози не підтверджено. Перевірте офіційні сповіщення.",
  };
  const active = airAlerts.length > 0;
  const first = airAlerts.find((item) => alertLevelFrom(item, kyiv) === "red") ?? airAlerts[0];
  return {
    state: active ? "active" : "inactive",
    checkedAt,
    sourceUrl: OFFICIAL_ALERT_MAP,
    startedAt: active ? String(first?.lastUpdate ?? first?.startedAt ?? kyiv.lastUpdate ?? "") || null : null,
    alertType: active ? String(first?.type ?? first?.alertType ?? first?.name ?? "Повітряна тривога") : null,
    level: active ? alertLevelFrom(first, kyiv) : "unknown",
  };
}

export const ALERT_SOURCE_URL = OFFICIAL_ALERT_MAP;
