// Cities of «Ветнір» (1.60).
//
// The pilot is Kyiv (records checked by hand and by phone) and the towns of
// Kyiv oblast around it (open-map records, being called one by one). Large
// cities are the next stage: they can be chosen today and show open-map
// records, clearly marked as not yet checked by us. The stage of a city says
// what we have done there, never what a clinic can do.
import type { Coordinates } from "@/lib/types";

export type CityStage = "pilot" | "pilot_region" | "next";

export interface City {
  id: string;
  name: string;
  /** "у Києві", "в Ірпені" — for sentences. */
  locative: string;
  oblast: string;
  center: Coordinates;
  /** Search radius around the centre, kilometres. */
  radiusKm: number;
  stage: CityStage;
}

const city = (id: string, name: string, locative: string, oblast: string, latitude: number, longitude: number, radiusKm: number, stage: CityStage): City =>
  ({ id, name, locative, oblast, center: { latitude, longitude }, radiusKm, stage });

export const KYIV_ID = "kyiv";

export const CITIES: City[] = [
  city("kyiv", "Київ", "у Києві", "Київ", 50.4501, 30.5234, 22, "pilot"),
  // Kyiv oblast: the towns people drive into Kyiv from, and the regional centres.
  city("brovary", "Бровари", "у Броварах", "Київська область", 50.511, 30.7909, 7, "pilot_region"),
  city("boryspil", "Бориспіль", "у Борисполі", "Київська область", 50.3527, 30.955, 7, "pilot_region"),
  city("irpin", "Ірпінь", "в Ірпені", "Київська область", 50.5218, 30.2506, 5, "pilot_region"),
  city("bucha", "Буча", "у Бучі", "Київська область", 50.5435, 30.212, 5, "pilot_region"),
  city("vyshneve", "Вишневе", "у Вишневому", "Київська область", 50.3895, 30.37, 4, "pilot_region"),
  city("boiarka", "Боярка", "у Боярці", "Київська область", 50.329, 30.288, 5, "pilot_region"),
  city("vyshhorod", "Вишгород", "у Вишгороді", "Київська область", 50.584, 30.489, 5, "pilot_region"),
  city("obukhiv", "Обухів", "в Обухові", "Київська область", 50.1072, 30.6211, 6, "pilot_region"),
  city("vasylkiv", "Васильків", "у Василькові", "Київська область", 50.178, 30.317, 5, "pilot_region"),
  city("fastiv", "Фастів", "у Фастові", "Київська область", 50.0747, 29.918, 5, "pilot_region"),
  city("bila-tserkva", "Біла Церква", "у Білій Церкві", "Київська область", 49.7968, 30.1311, 8, "pilot_region"),
  city("pereiaslav", "Переяслав", "у Переяславі", "Київська область", 50.065, 31.445, 5, "pilot_region"),
  // Next: the largest cities, west to east.
  city("lviv", "Львів", "у Львові", "Львівська область", 49.8397, 24.0297, 12, "next"),
  city("uzhhorod", "Ужгород", "в Ужгороді", "Закарпатська область", 48.6208, 22.2879, 7, "next"),
  city("lutsk", "Луцьк", "у Луцьку", "Волинська область", 50.7472, 25.3254, 8, "next"),
  city("rivne", "Рівне", "у Рівному", "Рівненська область", 50.6199, 26.2516, 8, "next"),
  city("ternopil", "Тернопіль", "у Тернополі", "Тернопільська область", 49.5535, 25.5948, 8, "next"),
  city("ivano-frankivsk", "Івано-Франківськ", "в Івано-Франківську", "Івано-Франківська область", 48.9226, 24.7111, 8, "next"),
  city("chernivtsi", "Чернівці", "у Чернівцях", "Чернівецька область", 48.2921, 25.9358, 8, "next"),
  city("khmelnytskyi", "Хмельницький", "у Хмельницькому", "Хмельницька область", 49.4229, 26.9871, 8, "next"),
  city("zhytomyr", "Житомир", "у Житомирі", "Житомирська область", 50.2547, 28.6587, 8, "next"),
  city("vinnytsia", "Вінниця", "у Вінниці", "Вінницька область", 49.2331, 28.4682, 9, "next"),
  city("chernihiv", "Чернігів", "у Чернігові", "Чернігівська область", 51.4982, 31.2893, 8, "next"),
  city("cherkasy", "Черкаси", "у Черкасах", "Черкаська область", 49.4444, 32.0598, 9, "next"),
  city("kropyvnytskyi", "Кропивницький", "у Кропивницькому", "Кіровоградська область", 48.5079, 32.2623, 8, "next"),
  city("sumy", "Суми", "у Сумах", "Сумська область", 50.9077, 34.7981, 8, "next"),
  city("poltava", "Полтава", "у Полтаві", "Полтавська область", 49.5883, 34.5514, 9, "next"),
  city("kharkiv", "Харків", "у Харкові", "Харківська область", 49.9935, 36.2304, 15, "next"),
  city("dnipro", "Дніпро", "у Дніпрі", "Дніпропетровська область", 48.4647, 35.0462, 15, "next"),
  city("kryvyi-rih", "Кривий Ріг", "у Кривому Розі", "Дніпропетровська область", 47.9105, 33.3918, 14, "next"),
  city("zaporizhzhia", "Запоріжжя", "у Запоріжжі", "Запорізька область", 47.8388, 35.1396, 12, "next"),
  city("mykolaiv", "Миколаїв", "у Миколаєві", "Миколаївська область", 46.975, 31.9946, 10, "next"),
  city("odesa", "Одеса", "в Одесі", "Одеська область", 46.4825, 30.7233, 14, "next"),
  city("kherson", "Херсон", "у Херсоні", "Херсонська область", 46.6354, 32.6169, 9, "next"),
];

/** Larger towns first (approximate 2021 population), each stage on its own: when a map has
 * no room for every label, these speak first. Kyiv is the pilot and always labelled. */
export const BY_SIZE = ["kharkiv", "odesa", "dnipro", "lviv", "zaporizhzhia", "kryvyi-rih", "mykolaiv", "vinnytsia", "chernihiv",
  "kherson", "poltava", "khmelnytskyi", "cherkasy", "chernivtsi", "zhytomyr", "sumy", "rivne", "ivano-frankivsk", "ternopil",
  "kropyvnytskyi", "lutsk", "uzhhorod", "bila-tserkva", "brovary", "irpin", "boryspil", "fastiv", "vyshneve", "bucha",
  "vasylkiv", "boiarka", "obukhiv", "vyshhorod", "pereiaslav"];

const BY_ID = new Map(CITIES.map((c) => [c.id, c]));

export function cityById(id: string | null | undefined): City | undefined {
  return id ? BY_ID.get(id) : undefined;
}

export const KYIV = BY_ID.get(KYIV_ID)!;

/** A place without a city belongs to Kyiv: every record before 1.60 is from Kyiv. */
export function cityIdOf(place: { city?: string }): string {
  return place.city ?? KYIV_ID;
}

export const STAGE_LABELS: Record<CityStage, string> = {
  pilot: "Є перевірені заклади",
  pilot_region: "Обдзвонюємо заклади",
  next: "Наступний етап",
};

/** What we can honestly say about the records of a city, before anyone opens one. */
export const STAGE_NOTES: Record<CityStage, string> = {
  pilot: "У картці видно спосіб і дату перевірки, якщо вони відомі. Частина даних з відкритої мапи ще не перевірена.",
  pilot_region: "Заклади з відкритих даних (OpenStreetMap, Overture Maps). Ми саме обдзвонюємо їх; поки що телефонуйте перед виїздом.",
  next: "Заклади з відкритих даних (OpenStreetMap, Overture Maps). Ми їх ще не перевіряли: телефонуйте перед виїздом.",
};

const R = 6371;
export function distanceKm(a: Coordinates, b: Coordinates): number {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad, dLng = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The city a point belongs to: inside a city's own radius wins (the smaller
 * town first, so Irpin is not swallowed by Kyiv's wide circle), otherwise the
 * nearest city within `maxKm`. Null when nobody is near — we never guess.
 */
export function nearestCity(point: Coordinates, maxKm = 60): { city: City; distanceKm: number } | null {
  const ranked = CITIES.map((c) => ({ city: c, distanceKm: distanceKm(point, c.center) }));
  const inside = ranked.filter((r) => r.distanceKm <= r.city.radiusKm).sort((a, b) => a.city.radiusKm - b.city.radiusKm || a.distanceKm - b.distanceKm);
  if (inside.length) return inside[0];
  const nearest = ranked.sort((a, b) => a.distanceKm - b.distanceKm)[0];
  return nearest && nearest.distanceKm <= maxKm ? nearest : null;
}

/** The pilot first (Kyiv, then the oblast), then the next cities, each group by name. */
export function citiesByStage(): { stage: CityStage; cities: City[] }[] {
  return (["pilot", "pilot_region", "next"] as const).map((stage) => ({
    stage,
    cities: CITIES.filter((c) => c.stage === stage).sort((a, b) => a.name.localeCompare(b.name, "uk")),
  }));
}

/** Where "/cities?next=…" may send the reader: same-site paths only, so no open redirect hides in it. */
export function safeNextPath(value: string | null | undefined, fallback = "/nearby"): string {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") ? value : fallback;
}
