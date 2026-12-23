// Builds src/lib/data/places.ts from a manually-curated list of REAL Kyiv pet
// businesses (names/addresses/phones/sites compiled from official websites and
// public directories: aldenvet.ua, avet.kiev.ua, masterzoo.ua, locator.ua, 2gis,
// official salon sites). See docs/DATASET_NOTES.md for provenance + caveats.
//
// Honesty rules baked in:
//  - emergencyAvailable: false throughout. An attributed all-day claim is
//    not confirmation of walk-in admission or of emergency availability.
//  - No "emergency_vet" category -> public emergency results stay honestly empty.
//  - verifiedBy is an honest method label, NOT a person claiming phone calls.
//  - Coordinates are approximate (street/district level) — flagged in NOTES.
import { readFileSync, writeFileSync } from "node:fs";
import { applyPhoneChecks, readPhoneChecks } from "./phone-checks.mjs";

const VERIFIED_AT = "2026-06-29";
const MAVET_VERIFIED_AT = "2026-09-07";
const MUNICIPAL_RULES_VERIFIED_AT = "2026-09-17";
const AVET_SOURCE_CHECKED_AT = "2026-09-21";
const MUNICIPAL_SOURCE = "https://kyivcity.gov.ua/news/komunalni_veterinarni_kliniki_kiyeva_zminili_rezhim_roboti_pid_chas_povitryanikh_trivog/";
const CANDIDATES_ADDED_AT = "2026-07-02";
const VERIFIED_BY = "VetNear team (public listings + official sites)";
const SOURCE_LABEL = "Офіційний сайт / публічні каталоги";

// Ukrainian -> Latin slug transliteration.
const TR = {
  а:"a",б:"b",в:"v",г:"h",ґ:"g",д:"d",е:"e",є:"ie",ж:"zh",з:"z",и:"y",і:"i",ї:"i",
  й:"i",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"kh",
  ц:"ts",ч:"ch",ш:"sh",щ:"shch",ь:"",ю:"iu",я:"ia","'":"",'’':"",ʼ:"",
};
function slugify(s) {
  return s.toLowerCase().split("").map((c) => (c in TR ? TR[c] : /[a-z0-9]/.test(c) ? c : "-")).join("")
    .replace(/-+/g, "-").replace(/^-|-$/g, "");
}

// Only call with a schedule specific to the source/branch, never a category default.
const daily = (open, close) => Array.from({ length: 7 }, (_, day) => ({ day, open, close }));
// false flags are non-eligibility for a positive filter, not proof of absence.
const unknownFlags = {
  hasSurgery: false, hasUltrasound: false, hasXray: false, hasPharmacy: false,
  emergencyAvailable: false, appointmentRequired: false, deliveryAvailable: false, pickupAvailable: false,
};

// ── Curated REAL businesses ────────────────────────────────────────────────
const A = "+380800351088"; // Alden-Vet hotline
const MZ = "+380800212002"; // MasterZoo hotline
const RAW = [
  // Veterinary clinics
  ["Алден-Вет (Позняки)", "veterinary_clinic", "darnytskyi", "вул. Анни Ахматової, 16А", A, "https://aldenvet.ua", 50.3998, 30.6285],
  ["Алден-Вет (Оболонь, Героїв Дніпра)", "veterinary_clinic", "obolonskyi", "вул. Героїв Дніпра, 18", A, "https://aldenvet.ua", 50.5225, 30.4985],
  ["Алден-Вет (Троєщина)", "veterinary_clinic", "desnianskyi", "вул. Миколи Закревського, 87", A, "https://aldenvet.ua", 50.5160, 30.6010],
  ["Алден-Вет (Нивки)", "veterinary_clinic", "sviatoshynskyi", "вул. Мрії, 30", A, "https://aldenvet.ua", 50.4585, 30.4120],
  ["Алден-Вет ВетПро (Оболонь)", "veterinary_clinic", "obolonskyi", "просп. Володимира Івасюка, 6, корп. 6", A, "https://aldenvet.ua", 50.5050, 30.4980],
  ["Алден-Вет (Оболонь, Приозерна)", "veterinary_clinic", "obolonskyi", "вул. Приозерна, 12а", A, "https://aldenvet.ua", 50.5080, 30.4960],
  ["А-Вет (Оболонь)", "veterinary_clinic", "obolonskyi", "просп. Володимира Івасюка, 8, корп. 8", "+380505371000", "https://avet.kiev.ua", 50.5045, 30.4975],
  ["Мика-вет", "veterinary_clinic", "darnytskyi", "просп. Петра Григоренка, 5а", "+380681060160", null, 50.3960, 30.6230],
  ["Ветклініка Нагорного", "veterinary_clinic", "podilskyi", "вул. Воздвиженська, 27", "+380677789422", null, 50.4640, 30.5100],
  ["Альфа-Вет", "veterinary_clinic", "holosiivskyi", "вул. Топольова, 3", "+380662534451", null, 50.3920, 30.4750],
  ["Зоодоктор", "veterinary_clinic", "desnianskyi", "просп. Лісовий, 39а", "+380443315010", null, 50.4880, 30.6280],
  ["Комунальна ветклініка Дарницького району", "veterinary_clinic", "darnytskyi", "вул. Вірменська, 29", "+380975639279", MUNICIPAL_SOURCE, 50.409507, 30.673359],
  ["Комунальна ветклініка Подільського району", "veterinary_clinic", "podilskyi", "вул. Ярославська, 13-А", "+380635365337", MUNICIPAL_SOURCE, 50.4682, 30.5108],
  ["Комунальна ветклініка Деснянського району", "veterinary_clinic", "desnianskyi", "вул. Героїв Енергетиків, 5-А", "+380635520776", MUNICIPAL_SOURCE, 50.5197, 30.6426],
  ["Мир тварин", "veterinary_clinic", "darnytskyi", "вул. Урлівська, 4", "+380970754715", null, 50.3970, 30.6300],
  ["VetCityPets", "veterinary_clinic", "obolonskyi", "вул. Героїв полку «Азов», 5б", "+380682400203", null, 50.5150, 30.4970],
  ["SuperVet", "veterinary_clinic", "dniprovskyi", "вул. Челябінська, 13", "+380443626159", null, 50.4280, 30.6080],
  ["MAVET Clinic & Groom", "veterinary_clinic", "sviatoshynskyi", "Берестейський просп., 109А", "+380676617979", "https://mavetkyiv.com/", 50.456049, 30.373891],
  // Pet stores — MasterZoo
  ["MasterZoo (Dream Town)", "pet_store", "obolonskyi", "Оболонський просп., 21Б, ТРЦ «Dream Town»", MZ, "https://masterzoo.ua", 50.5230, 30.4990],
  ["MasterZoo (River Mall)", "pet_store", "darnytskyi", "Дніпровська наб., 12, ТРЦ «River Mall»", MZ, "https://masterzoo.ua", 50.3960, 30.6135],
  ["MasterZoo (Sky Mall)", "pet_store", "dniprovskyi", "просп. Романа Шухевича, 2т, ТРЦ «Sky Mall»", MZ, "https://masterzoo.ua", 50.5130, 30.6020],
  ["MasterZoo (Район)", "pet_store", "desnianskyi", "вул. Миколи Лаврухіна, 4, ТРЦ «Район»", MZ, "https://masterzoo.ua", 50.5185, 30.6155],
  ["MasterZoo (Хіт Mall)", "pet_store", "sviatoshynskyi", "Берестейський просп., 134/1, ТРЦ «Хіт Mall»", MZ, "https://masterzoo.ua", 50.4560, 30.4040],
  ["MasterZoo (Теремки)", "pet_store", "holosiivskyi", "вул. Самійла Кішки, 10/1", MZ, "https://masterzoo.ua", 50.3585, 30.4660],
  ["MasterZoo (Республіка)", "pet_store", "holosiivskyi", "Кільцева дорога, 1, ТРЦ «Республіка»", MZ, "https://masterzoo.ua", 50.3470, 30.4480],
  ["MasterZoo (Поділ)", "pet_store", "podilskyi", "вул. Ярославська, 56", MZ, "https://masterzoo.ua", 50.4660, 30.5120],
  ["MasterZoo (Lavina)", "pet_store", "sviatoshynskyi", "вул. Берковецька, 6Д, ТРЦ «Lavina Mall»", MZ, "https://masterzoo.ua", 50.4880, 30.4050],
  ["MasterZoo (Софії Русової)", "pet_store", "darnytskyi", "вул. Софії Русової, 3", MZ, "https://masterzoo.ua", 50.3980, 30.6310],
  // Vet pharmacies (pharmacy desks at Alden-Vet clinics)
  ["Ветаптека Алден-Вет (Оболонь)", "vet_pharmacy", "obolonskyi", "вул. Героїв Дніпра, 18", A, "https://aldenvet.ua", 50.5226, 30.4986],
  ["Ветаптека Алден-Вет (Позняки)", "vet_pharmacy", "darnytskyi", "вул. Анни Ахматової, 16А", A, "https://aldenvet.ua", 50.3999, 30.6286],
  // Grooming
  ["Грумінг-салон на Соборності", "grooming", "dniprovskyi", "просп. Соборності, 7Б", "+380962070004", null, 50.4380, 30.6050],
  ["PUGGI (Березняки)", "grooming", "dniprovskyi", "просп. Павла Тичини, 18/1", "+380967930171", "https://puggi.com.ua", 50.4300, 30.5950],
  // Boarding
  ["Dog City (ВДНХ)", "pet_boarding", "holosiivskyi", "Голосіївський р-н (ВДНХ), Київ", "+380678939393", "https://dogcity.ua", 50.3760, 30.4770],
];

const SOCIALS = {
  "PUGGI (Березняки)": { instagram: "https://instagram.com/puggi.grooming" },
  "Dog City (ВДНХ)": { instagram: "https://instagram.com/dogcityua", facebook: "https://facebook.com/DogCityUa" },
};

// ── CANDIDATES (web-researched 2026-07-02, NOT yet human-verified) ──────────
// Compiled from official sites (aldenvet.ua/contacts, zoolux.clinic,
// masterzoo.ua/ua/zoomarketi, artvet.kiev.ua, lessy.kiev.ua, avet.kiev.ua,
// dambo.com.ua) and public directories (locator.ua, petlive.com.ua).
// These are published with verificationStatus "needs_review" + dataWarning
// until a human confirms phone/hours/address (flip via review workflow).
// Coordinates are street/district-level approximations — re-geocode on review.
const CANDIDATE_VERIFY_HINT =
  "Дані зібрано з публічних джерел 2026-07-02 і ще не підтверджені командою «Ветнір». Перевірте телефон та графік перед візитом.";
const ZL = "+380443448888"; // Zoolux contact center (zoolux.clinic)
const AV = "+380505371000"; // A-Vet (avet.kiev.ua)
const ARTV = "+380673863270"; // ArtVet (artvet.kiev.ua)
// [name, category, district, address, phone, website, lat, lng, sourceUrl]
const RAW_CANDIDATES = [
  // Veterinary clinics — Alden-Vet network (official contacts page)
  ["Алден-Вет (Центр, Антоновича)", "veterinary_clinic", "holosiivskyi", "вул. Антоновича, 32", A, "https://aldenvet.ua", 50.4330, 30.5150, "https://aldenvet.ua/contacts/"],
  ["Алден-Вет (Солом'янка)", "veterinary_clinic", "solomianskyi", "просп. Валерія Лобановського, 10А", A, "https://aldenvet.ua", 50.4180, 30.4720, "https://aldenvet.ua/contacts/"],
  ["Алден-Вет (Нивки, Естонська)", "veterinary_clinic", "shevchenkivskyi", "вул. Естонська, 51", A, "https://aldenvet.ua", 50.4650, 30.4190, "https://aldenvet.ua/contacts/"],
  ["Алден-Вет (Позняки, Гришка)", "veterinary_clinic", "darnytskyi", "вул. Михайла Гришка, 4", A, "https://aldenvet.ua", 50.3980, 30.6350, "https://aldenvet.ua/contacts/"],
  ["ВетПро (Голосіїв)", "veterinary_clinic", "holosiivskyi", "вул. Васильківська, 16", "+380970156141", "https://aldenvet.ua", 50.4025, 30.5170, "https://aldenvet.ua/contacts/"],
  ["ВетПро (Позняки, Драгоманова)", "veterinary_clinic", "darnytskyi", "вул. Драгоманова, 31В", "+380681507015", "https://aldenvet.ua", 50.4090, 30.6360, "https://aldenvet.ua/contacts/"],
  // Veterinary clinics — Zoolux network (official site)
  ["Зоолюкс (Центр, Дмитрівська)", "veterinary_clinic", "shevchenkivskyi", "вул. Дмитрівська, 39", ZL, "https://zoolux.clinic", 50.4535, 30.4890, "https://zoolux.clinic"],
  ["Зоолюкс (Харківський, Ревуцького)", "veterinary_clinic", "darnytskyi", "вул. Ревуцького, 42В", ZL, "https://zoolux.clinic", 50.4090, 30.6560, "https://zoolux.clinic"],
  ["Зоолюкс (Оболонь)", "veterinary_clinic", "obolonskyi", "просп. Володимира Івасюка, 2Д", ZL, "https://zoolux.clinic", 50.4860, 30.4930, "https://zoolux.clinic"],
  // Veterinary clinics — independent (official sites / public directories)
  ["АртВет (Троєщина)", "veterinary_clinic", "desnianskyi", "вул. Милославська, 43", ARTV, "https://artvet.kiev.ua", 50.5230, 30.6110, "https://artvet.kiev.ua"],
  ["АртВет (Антоновича)", "veterinary_clinic", "holosiivskyi", "вул. Антоновича, 125", ARTV, "https://artvet.kiev.ua", 50.4210, 30.5190, "https://artvet.kiev.ua"],
  ["Лессі (Оболонь)", "veterinary_clinic", "obolonskyi", "вул. Зої Гайдай, 5", "+380444266976", "https://lessy.kiev.ua", 50.5110, 30.5010, "https://lessy.kiev.ua"],
  ["Ветсервіс (Голосіїв)", "veterinary_clinic", "holosiivskyi", "просп. Голосіївський, 82", "+380730717042", null, 50.3830, 30.4890, "https://petlive.com.ua/biz/clinics-alden-vet-4"],
  ["Ветдопомога «Пальма» (Троєщина)", "veterinary_clinic", "desnianskyi", "вул. Миколи Закревського, 9", "+380445478034", null, 50.5040, 30.5890, "https://locator.ua/kyiv/veterynarni-kliniky/troeshchyna/en/"],
  ["Алден-Вет (Троєщина, Бальзака)", "veterinary_clinic", "desnianskyi", "вул. Оноре де Бальзака, 6", "+380442363322", "https://aldenvet.ua", 50.5060, 30.6020, "https://locator.ua/kyiv/veterynarni-kliniky/troeshchyna/en/"],
  // Pet stores — MasterZoo branches (official store list)
  ["MasterZoo (Ocean Plaza)", "pet_store", "holosiivskyi", "вул. Антоновича, 176, ТРЦ «Ocean Plaza»", MZ, "https://masterzoo.ua", 50.4120, 30.5210, "https://masterzoo.ua/ua/zoomarketi/"],
  ["MasterZoo (Retroville)", "pet_store", "podilskyi", "просп. Європейського Союзу, 47, ТРЦ «Retroville»", MZ, "https://masterzoo.ua", 50.4980, 30.4440, "https://masterzoo.ua/ua/zoomarketi/"],
  ["MasterZoo (New Way)", "pet_store", "darnytskyi", "вул. Архітектора Вербицького, 1, ТЦ «New Way»", MZ, "https://masterzoo.ua", 50.4110, 30.6520, "https://masterzoo.ua/ua/zoomarketi/"],
  ["MasterZoo (Аркадія, Борщагівська)", "pet_store", "solomianskyi", "вул. Борщагівська, 154А, ТЦ «Аркадія»", MZ, "https://masterzoo.ua", 50.4480, 30.4530, "https://masterzoo.ua/ua/zoomarketi/"],
  ["MasterZoo (Регіна)", "pet_store", "sviatoshynskyi", "вул. Академіка Булаховського, 3А, ТЦ «Регіна»", MZ, "https://masterzoo.ua", 50.4650, 30.3690, "https://masterzoo.ua/ua/zoomarketi/"],
  ["MasterZoo (Smart Plaza)", "pet_store", "obolonskyi", "просп. Оболонський, 19, ТЦ «Smart Plaza»", MZ, "https://masterzoo.ua", 50.5010, 30.4980, "https://masterzoo.ua/ua/zoomarketi/"],
  ["MasterZoo (Академ Сіті)", "pet_store", "sviatoshynskyi", "просп. Академіка Палладіна, 16, ТЦ «Академ Сіті»", MZ, "https://masterzoo.ua", 50.4630, 30.3390, "https://masterzoo.ua/ua/zoomarketi/"],
  ["MasterZoo (Прорізна)", "pet_store", "shevchenkivskyi", "вул. Прорізна, 22", MZ, "https://masterzoo.ua", 50.4470, 30.5170, "https://masterzoo.ua/ua/novini/zoomagazin-u-m.-kiiv-vul.-prorizna-22/"],
  ["MasterZoo (Piramida)", "pet_store", "darnytskyi", "вул. Олександра Мишуги, 4, ТРЦ «Piramida»", MZ, "https://masterzoo.ua", 50.3970, 30.6390, "https://masterzoo.ua/ua/zoomarketi/"],
  ["MasterZoo (Бальзака)", "pet_store", "desnianskyi", "вул. Оноре де Бальзака, 85", MZ, "https://masterzoo.ua", 50.5230, 30.6250, "https://masterzoo.ua/ua/zoomarketi/"],
  ["MasterZoo (Novus, Бажана)", "pet_store", "darnytskyi", "просп. Миколи Бажана, 8, ТЦ «Novus»", MZ, "https://masterzoo.ua", 50.3920, 30.6270, "https://masterzoo.ua/ua/zoomarketi/"],
  ["MasterZoo (Good Life)", "pet_store", "pecherskyi", "вул. Іоанна Павла II, 5, ТЦ «Good Life»", MZ, "https://masterzoo.ua", 50.4230, 30.5430, "https://masterzoo.ua/ua/zoomarketi/"],
  ["MasterZoo (ТЦ Дарниця)", "pet_store", "dniprovskyi", "просп. Соборності, 2/1А, ТЦ «Дарниця»", MZ, "https://masterzoo.ua", 50.4450, 30.6030, "https://masterzoo.ua/ua/zoomarketi/"],
  // Grooming
  ["Dambo Grooming (Позняки)", "grooming", "darnytskyi", "вул. Олександра Мишуги, 12", "+380800335902", "https://dambo.com.ua", 50.3950, 30.6360, "https://dambo.com.ua/ua/grooming-salon"],
  ["Грумерня Алден-Вет (Центр)", "grooming", "holosiivskyi", "вул. Антоновича, 32", A, "https://aldenvet.ua", 50.4330, 30.5150, "https://aldenvet.ua"],
  ["Кав'ярня & грумерня PUPS&CUPS (Оболонь)", "grooming", "obolonskyi", "Оболонська набережна, 7, корп. 1", A, "https://aldenvet.ua", 50.4900, 30.5250, "https://aldenvet.ua"],
  ["Грумінг А-Вет (Оболонь)", "grooming", "obolonskyi", "просп. Володимира Івасюка, 8, корп. 8", AV, "https://avet.kiev.ua/gruming/", 50.5045, 30.4975, "https://avet.kiev.ua/gruming/"],
  // Vet pharmacies (pharmacy/store desks at clinics)
  ["Ветаптека Зоолюкс (Дмитрівська)", "vet_pharmacy", "shevchenkivskyi", "вул. Дмитрівська, 39", ZL, "https://zoolux.clinic", 50.4536, 30.4891, "https://zoolux.clinic"],
  ["Ветаптека А-Вет (Оболонь)", "vet_pharmacy", "obolonskyi", "просп. Володимира Івасюка, 8, корп. 8", AV, "https://avet.kiev.ua", 50.5046, 30.4976, "https://avet.kiev.ua"],
];

const DESC = {
  veterinary_clinic: (n) => `${n} — ветеринарна клініка в Києві. Дані зібрано з офіційних і публічних джерел; графік та невідкладний прийом уточнюйте за телефоном.`,
  pet_store: (n) => `${n} — запис у розділі зоомагазинів Києва. Наявність товарів уточнюйте перед візитом.`,
  vet_pharmacy: (n) => `${n} — запис у розділі ветаптек Києва. Наявність потрібного препарату уточнюйте перед візитом.`,
  grooming: (n) => `${n} — запис у розділі грумінгу Києва. Уточніть послугу й умови запису.`,
  pet_boarding: (n) => `${n} — перетримка у Києві. Уточніть умови та наявність місць.`,
};

// A-Vet (Оболонь) was re-checked on 2026-11-06 against the provider's current
// website and an independent directory. The 24/7 inpatient unit is recorded as
// stated by those sources; it is still NOT phone-confirmed, so
// emergencyAvailable stays false and the card carries a warning.
const AVET_REVIEWED_AT = "2026-11-06";

const places = RAW.map(([name, category, district, address, phone, website, lat, lng], i) => {
  const isMavet = name === "MAVET Clinic & Groom";
  const isAvet = name === "А-Вет (Оболонь)";
  const isMunicipal = name.startsWith("Комунальна ветклініка");
  const recordDate = isMunicipal ? MUNICIPAL_RULES_VERIFIED_AT : isAvet ? AVET_SOURCE_CHECKED_AT : isMavet ? MAVET_VERIFIED_AT : VERIFIED_AT;
  const slug = `${slugify(name)}-${i + 1}`;
  const flags = {
    ...unknownFlags,
    hasSurgery: isMavet || isMunicipal || isAvet,
    hasUltrasound: isMavet || isMunicipal || isAvet,
    hasXray: isAvet,
    hasPharmacy: category === "vet_pharmacy",
  };
  return {
    id: slug,
    slug,
    name,
    category,
    description: isMunicipal
      ? `${name} — офіційна клініка КП «Київська міська лікарня ветеринарної медицини». За жовтої загрози прийом триває, за червоної клініка зачиняється.`
      : isAvet
        ? "Сайт А-Вет описує стаціонар для собак і котів, операційну та автономне живлення. Нічний прийом пацієнтів дзвінком не підтверджено."
        : DESC[category](name),
    address,
    district,
    latitude: lat,
    longitude: lng,
    phone,
    ...(website ? { website } : {}),
    ...(SOCIALS[name] ? { socialLinks: SOCIALS[name] } : {}),
    workingHours: isMunicipal ? daily("09:00", "19:00") : isMavet ? daily("09:00", "21:00") : [],
    isOpen24_7: isAvet,
    services: isMavet
      ? ["Терапія", "Вакцинація", "Хірургія", "УЗД", "Лабораторія", "Стоматологія", "Стаціонар", "Чіпування", "Документи", "Грумінг"]
      : isMunicipal
        ? ["Терапія", "Хірургія", "Вакцинація", "Стоматологія", "УЗД", "Лабораторія"]
      : isAvet
        ? ["Стаціонар", "Кисневі бокси", "Операційна"]
      : [],
    animalTypes: isMavet || isAvet ? ["dog", "cat"] : [],
    tags: isMavet ? ["Ветклініка", "Грумінг", "Стаціонар"] : isMunicipal ? ["Комунальна клініка", "Вакцинація"] : [],
    ...flags,
    verified: !isAvet,
    claimed: false,
    status: "approved",
    rating: 0, // existing schema uses zero for "no sourced rating"
    createdAt: `${recordDate}T09:00:00.000Z`,
    updatedAt: `${isAvet ? AVET_REVIEWED_AT : recordDate}T09:00:00.000Z`,
    // Provenance
    dataSource: isAvet ? "manual_unverified" : "manual_verified",
    verificationStatus: isAvet ? "source_checked" : "verified",
    lastVerifiedAt: isAvet ? AVET_REVIEWED_AT : recordDate,
    verifiedBy: isAvet ? "VetNear team (official provider website and an independent directory checked; not phone-confirmed)" : isMunicipal ? "VetNear team (official Kyiv public source)" : isMavet ? "VetNear team (official public website checked; not phone-confirmed)" : VERIFIED_BY,
    sourceLabel: isAvet ? "Офіційний сайт А-Вет" : isMunicipal ? "КМДА — режим роботи комунальних ветклінік" : isMavet ? "Офіційний сайт MAVET" : SOURCE_LABEL,
    ...(isMavet ? {
      dataWarning: "Графік 09:00–21:00 підтверджено офіційним сайтом. Фраза «24/7 на зв’язку» не означає цілодобовий прийом; перед терміновим візитом зателефонуйте.",
      emergencyNotes: "Офіційний сайт просить телефонувати у термінових випадках, але не заявляє цілодобовий прийом. Зоомагазин позначено як «незабаром» і не опубліковано окремою точкою.",
    } : {}),
    ...(isAvet ? {
      dataWarning: "Заклад заявляє режим 24/7 та нічного лікаря. Нічний прийом і умови роботи під час тривоги дзвінком не підтверджено.",
      emergencyNotes: "Зателефонуйте дорогою. Нічний прийом заявлений на Івасюка, 8, корп. 8; амбулаторія на Івасюка, 4 працює 09:00–21:00.",
      nightDoctorOnSite: true,
      emergencyIntakeMode: "call_first",
      autonomousPower: true,
      oxygenBoxCount: 6,
      nightDiagnostics: ["Лабораторія", "Рентген", "УЗД"],
    } : {}),
    ...(isMunicipal ? {
      alertPolicy: "municipal_severity_based",
      routeByAddress: true,
      dataWarning: "За жовтої загрози клініка продовжує роботу; за червоної — припиняє прийом і зачиняється. Перед виїздом перевірте статус та зателефонуйте.",
      emergencyNotes: "Не є цілодобовою. Під час червоної повітряної загрози маршрут до клініки блокується.",
    } : {}),
    ...(website ? { sourceUrl: website } : {}),
  };
});

// ── OPEN-SOURCE DESK CHECK (2026-12-01) ──────────────────────────────────────
// Each candidate compared with an open source: the chain's official site, the
// chain's official store pages, or a public directory. This corrects data and
// says honestly what could not be confirmed. It is NOT a phone verification:
// candidates stay "needs_review" (owner's decision, 2026-12-01).
const OPEN_CHECK_AT = "2026-12-01";
const ALDEN_CONTACTS = "https://aldenvet.ua/contacts/";
const MZ_STORES = "https://masterzoo.zakaz.ua/en/stores/kyiv/";
const confirmed = (note, sourceUrl) => ({ outcome: "confirmed", note, sourceUrl });
const corrected = (note, sourceUrl, patch) => ({ outcome: "corrected", note, sourceUrl, patch });
const notFound = (note, sourceUrl) => ({ outcome: "not_found", note, sourceUrl });
const unconfirmed = (note, sourceUrl, patch) => ({ outcome: "unconfirmed", note, sourceUrl, patch });
const MZ_OK = confirmed("Адресу звірено зі сторінкою магазину мережі MasterZoo.", MZ_STORES);
const OPEN_CHECK = {
  "Алден-Вет (Центр, Антоновича)": corrected("Адресу підтверджено на офіційному сайті мережі; телефон замінено на прямий номер філії.", ALDEN_CONTACTS, { phone: "+380681516107" }),
  "Алден-Вет (Солом'янка)": corrected("Адресу підтверджено на офіційному сайті мережі; телефон замінено на прямий номер філії.", ALDEN_CONTACTS, { phone: "+380635698521" }),
  "Алден-Вет (Нивки, Естонська)": notFound("Цієї адреси немає в офіційному списку клінік мережі. Філія мережі на Нивках зазначена на вул. Мрії, 30.", ALDEN_CONTACTS),
  "Алден-Вет (Позняки, Гришка)": corrected("Уточнено номер будинку (4А) і прямий телефон філії за офіційним сайтом мережі.", ALDEN_CONTACTS, { address: "вул. Михайла Гришка, 4А", phone: "+380962251049" }),
  "ВетПро (Голосіїв)": corrected("Офіційний сайт мережі «Алден-Вет» підтверджує ВетПро на Васильківській, 16; телефон оновлено.", ALDEN_CONTACTS, { phone: "+380955825745" }),
  "ВетПро (Позняки, Драгоманова)": notFound("Цієї адреси немає в офіційному списку: ВетПро зазначено на Васильківській, 16 та просп. Володимира Івасюка, 6, корп. 6 (Оболонь).", ALDEN_CONTACTS),
  "Алден-Вет (Троєщина, Бальзака)": notFound("Цієї адреси немає в офіційному списку клінік мережі. Філія на Троєщині зазначена на вул. Миколи Закревського, 87.", ALDEN_CONTACTS),
  "Зоолюкс (Центр, Дмитрівська)": confirmed("Адресу й телефон звірено з офіційним сайтом мережі.", "https://zoolux.clinic"),
  "Зоолюкс (Харківський, Ревуцького)": confirmed("Адресу й телефон звірено з офіційним сайтом мережі.", "https://zoolux.clinic"),
  "Зоолюкс (Оболонь)": confirmed("Адресу й телефон звірено з офіційним сайтом мережі.", "https://zoolux.clinic"),
  "Ветаптека Зоолюкс (Дмитрівська)": unconfirmed("Клініку за адресою підтверджено, але окремої ветаптеки на офіційному сайті не знайдено.", "https://zoolux.clinic"),
  "АртВет (Троєщина)": unconfirmed("Не вдалося знайти відкрите джерело з цією адресою й телефоном."),
  "АртВет (Антоновича)": unconfirmed("Не вдалося знайти відкрите джерело з цією адресою й телефоном."),
  "Лессі (Оболонь)": corrected("Адресу підтверджено на офіційному сайті клініки; телефон оновлено за сайтом.", "https://lessy.kiev.ua", { phone: "+380506040782" }),
  "Ветсервіс (Голосіїв)": unconfirmed("У відкритих джерелах не знайдено клініки з цією назвою за цією адресою; попереднє посилання вело на сторінку іншої клініки.", undefined, { sourceUrl: null }),
  "Ветдопомога «Пальма» (Троєщина)": unconfirmed("Адресу (вул. Миколи Закревського, 9) підтверджує публічний каталог; телефон там прихований, тому номер не підтверджено.", "https://top20.ua/kyiv/dom-i-byit/domashnie-zhivotnyie/palma-veterinarnaya-klinika.html"),
  "MasterZoo (Ocean Plaza)": MZ_OK,
  "MasterZoo (Retroville)": MZ_OK,
  "MasterZoo (New Way)": MZ_OK,
  "MasterZoo (Аркадія, Борщагівська)": MZ_OK,
  "MasterZoo (Регіна)": MZ_OK,
  "MasterZoo (Smart Plaza)": MZ_OK,
  "MasterZoo (Академ Сіті)": MZ_OK,
  "MasterZoo (Прорізна)": MZ_OK,
  "MasterZoo (Бальзака)": MZ_OK,
  "MasterZoo (Good Life)": MZ_OK,
  "MasterZoo (ТЦ Дарниця)": MZ_OK,
  "MasterZoo (Piramida)": unconfirmed("Магазину за цією адресою немає серед відкритих сторінок магазинів мережі.", MZ_STORES),
  "MasterZoo (Novus, Бажана)": unconfirmed("Магазину за цією адресою немає серед відкритих сторінок магазинів мережі.", MZ_STORES),
  "Dambo Grooming (Позняки)": unconfirmed("Публічний каталог називає за цією адресою зооцентр Dambo; грумінг згадано лише у відгуках, телефон не підтверджено.", "https://top20.ua/kyiv/dim-i-pobut/zoomagazini/dambo-zootsentr.html"),
  "Грумерня Алден-Вет (Центр)": unconfirmed("Офіційна сторінка контактів мережі не згадує грумінг за цією адресою."),
  "Кав'ярня & грумерня PUPS&CUPS (Оболонь)": corrected("За адресою публічний каталог показує грумінг із кав'ярнею під іншою назвою. Телефон і сайт належали іншій мережі — їх прибрано.", "https://top20.ua/kyiv/dim-i-pobut/zoomagazini/kievskaya-masterskaya-gruminga-pitomnik.html", { phone: null, website: null, dataWarning: "Телефон і сайт, які були в записі, належали іншій мережі — ми їх прибрали. Назву за цією адресою не підтверджено (01.12.2026); зверніться до закладу на місці або через його сторінки." }),
  "Грумінг А-Вет (Оболонь)": confirmed("Адресу й телефон звірено з офіційною сторінкою грумінгу.", "https://avet.kiev.ua/gruming/"),
};
// ── REPEAT DESK CHECK (2026-12-02) ───────────────────────────────────────────
// Official pages re-read: aldenvet.ua/contacts, zoolux.clinic, lessy.kiev.ua,
// avet.kiev.ua/gruming. Each address AND the branch's own phone had to appear
// together on the official page. MasterZoo (403 to automated requests), ArtVet
// (site down) and the top20.ua directory were unreachable: those records keep
// their 2026-12-01 result. Still NOT a phone verification (no night intake).
const RECHECK_AT = "2026-12-02";
const RECHECK = {
  "Алден-Вет (Центр, Антоновича)": confirmed("Адресу й прямий телефон філії повторно звірено з офіційним сайтом мережі.", ALDEN_CONTACTS),
  "Алден-Вет (Солом'янка)": confirmed("Адресу й прямий телефон філії повторно звірено з офіційним сайтом мережі.", ALDEN_CONTACTS),
  "Алден-Вет (Позняки, Гришка)": confirmed("Адресу (4А) і прямий телефон філії повторно звірено з офіційним сайтом мережі.", ALDEN_CONTACTS),
  "ВетПро (Голосіїв)": confirmed("Офіційний сайт мережі «Алден-Вет» повторно підтверджує ВетПро на Васильківській, 16 і телефон філії.", ALDEN_CONTACTS),
  "Алден-Вет (Нивки, Естонська)": notFound("Повторно (02.12.2026): цієї адреси немає в офіційному списку клінік мережі. Філія на Нивках зазначена на вул. Мрії, 30.", ALDEN_CONTACTS),
  "ВетПро (Позняки, Драгоманова)": notFound("Повторно (02.12.2026): цієї адреси немає в офіційному списку. ВетПро зазначено на Васильківській, 16 та просп. Володимира Івасюка, 6, корп. 6.", ALDEN_CONTACTS),
  "Алден-Вет (Троєщина, Бальзака)": notFound("Повторно (02.12.2026): цієї адреси немає в офіційному списку клінік мережі. Філія на Троєщині зазначена на вул. Миколи Закревського, 87.", ALDEN_CONTACTS),
  "Грумерня Алден-Вет (Центр)": unconfirmed("Офіційна сторінка контактів мережі й далі не згадує грумінг за цією адресою (02.12.2026)."),
  "Зоолюкс (Центр, Дмитрівська)": confirmed("Адресу й телефон контакт-центру повторно звірено з офіційним сайтом мережі.", "https://zoolux.clinic"),
  "Зоолюкс (Харківський, Ревуцького)": confirmed("Адресу й телефон контакт-центру повторно звірено з офіційним сайтом мережі.", "https://zoolux.clinic"),
  "Зоолюкс (Оболонь)": confirmed("Адресу й телефон контакт-центру повторно звірено з офіційним сайтом мережі.", "https://zoolux.clinic"),
  "Лессі (Оболонь)": corrected("Адресу підтверджено на офіційному сайті клініки; сайт тепер вказує для Оболоні номер (099) 371-29-00 — телефон оновлено.", "https://lessy.kiev.ua", { phone: "+380993712900" }),
  "Грумінг А-Вет (Оболонь)": confirmed("Адресу й телефон повторно звірено з офіційною сторінкою грумінгу.", "https://avet.kiev.ua/gruming/"),
};
// A repeat check that only confirms keeps what the first check corrected (a
// branch's own phone, say); otherwise the correction would silently revert.
const latestCheck = (name) => (RECHECK[name]
  ? { ...RECHECK[name], patch: RECHECK[name].patch ?? OPEN_CHECK[name]?.patch, at: RECHECK_AT }
  : OPEN_CHECK[name] ? { ...OPEN_CHECK[name], at: OPEN_CHECK_AT } : undefined);
const displayDay = (iso) => iso.split("-").reverse().join(".");
const WARN = {
  confirmed: (at) => `Звірено з відкритим джерелом ${displayDay(at)}; деталі — під «Як перевірено». Дзвінком не підтверджено: перед візитом зателефонуйте.`,
  corrected: (at) => `Дані уточнено за відкритим джерелом ${displayDay(at)}; дзвінком ще не підтверджено. Перевірте графік перед візитом.`,
  not_found: (at) => `Цієї адреси немає в офіційному списку мережі (перевірка ${displayDay(at)}). Зателефонуйте, перш ніж їхати.`,
  unconfirmed: (at) => `Не вдалося підтвердити дані у відкритих джерелах (${displayDay(at)}). Зателефонуйте, перш ніж їхати.`,
};

// ── WITHDRAWN (2026-12-02, owner decision) ───────────────────────────────────
// Missing from the network's own branch list on two desk checks in a row. A
// night visitor must not be sent there, so they leave the catalogue entirely.
// Filtered AFTER numbering: the other candidates keep their ids and URLs.
const WITHDRAWN = new Set([
  "Алден-Вет (Нивки, Естонська)",
  "ВетПро (Позняки, Драгоманова)",
  "Алден-Вет (Троєщина, Бальзака)",
]);

const candidates = RAW_CANDIDATES.map(([name, category, district, rawAddress, rawPhone, rawWebsite, lat, lng, rawSourceUrl], i) => {
  const check = latestCheck(name);
  // An official page that lists this branch's address and phone: the record is
  // source-checked on that day. Never a phone check, never night intake.
  // A correction that had to drop the phone (wrong business) does not qualify.
  const sourceChecked = Boolean(check && (check.outcome === "confirmed" || check.outcome === "corrected") && check.patch?.phone !== null);
  const patch = check?.patch ?? {};
  const address = patch.address ?? rawAddress;
  const phone = "phone" in patch ? patch.phone : rawPhone;
  const website = "website" in patch ? patch.website : rawWebsite;
  const sourceUrl = "sourceUrl" in patch ? patch.sourceUrl : (check?.sourceUrl ?? rawSourceUrl);
  const slug = `${slugify(name)}-c${i + 1}`;
  // The A-Vet pharmacy shares the clinic's 2026-11-06 source check (see above).
  const isAvetPharmacy = name === "Ветаптека А-Вет (Оболонь)";
  // Dambo's current candidate record does not confirm this branch's service
  // species. The pharmacy has its own explicit, branch-specific source.
  const animals = isAvetPharmacy ? ["dog", "cat"] : [];
  return {
    id: slug,
    slug,
    name,
    category,
    description: isAvetPharmacy
      ? "Ветаптека при стаціонарному відділенні А-Вет. Наявність препарату та можливість придбання вночі уточнюйте телефоном."
      : DESC[category](name),
    address,
    district,
    latitude: lat,
    longitude: lng,
    ...(phone ? { phone } : {}),
    ...(website ? { website } : {}),
    workingHours: [],
    isOpen24_7: isAvetPharmacy,
    services: [],
    animalTypes: animals,
    tags: [],
    ...unknownFlags,
    hasPharmacy: isAvetPharmacy,
    // NOT verified: web-researched candidates awaiting human review.
    verified: false,
    claimed: false,
    status: "approved", // discoverable, but shown with the "На перевірці" badge
    rating: 0,
    createdAt: `${CANDIDATES_ADDED_AT}T09:00:00.000Z`,
    updatedAt: `${isAvetPharmacy ? AVET_REVIEWED_AT : CANDIDATES_ADDED_AT}T09:00:00.000Z`,
    // Provenance — honest: unverified, needs review, with the source it came from.
    dataSource: "manual_unverified",
    verificationStatus: isAvetPharmacy || sourceChecked ? "source_checked" : "needs_review",
    lastVerifiedAt: isAvetPharmacy ? AVET_REVIEWED_AT : sourceChecked ? check.at : null,
    verifiedBy: isAvetPharmacy ? "VetNear team (official provider website checked; stock not phone-confirmed)"
      : sourceChecked ? "Ветнір (офіційне відкрите джерело, без дзвінка)" : null,
    sourceLabel: isAvetPharmacy ? "Офіційна сторінка ветаптеки А-Вет"
      : sourceChecked ? `Відкрите джерело (звірено ${displayDay(check.at)}, без дзвінка)`
      : "Публічні джерела (потребує перевірки)",
    ...(isAvetPharmacy ? { sourceUrl: "https://avet.kiev.ua/vet-apteka-obolon/" } : sourceUrl ? { sourceUrl } : {}),
    dataWarning: isAvetPharmacy
      ? "Офіційний сайт заявляє роботу ветаптеки разом із клінікою 24/7. Перед поїздкою уточніть наявність препарату телефоном."
      : check ? (check.patch?.dataWarning ?? WARN[check.outcome](check.at)) : CANDIDATE_VERIFY_HINT,
    ...(check && !isAvetPharmacy ? { openSourceCheck: { checkedAt: check.at, outcome: check.outcome, note: check.note, ...(check.sourceUrl ? { sourceUrl: check.sourceUrl } : {}) } } : {}),
    ...(isAvetPharmacy ? { autonomousPower: true } : {}),
  };
}).filter((place) => !WITHDRAWN.has(place.name));

// Stand-alone editorial additions: never apply the category presets (hours,
// ratings, delivery, pickup) to a store where the operator did not confirm them.
const desnaSkySource = "https://velmart.ua/puhnasti-spravy-vidkryly-pershyj-okremyj-magazyn-u-kyyevi/";
const desnaSkyStore = {
  id: "pukhnasti-spravy-desna-sky", slug: "pukhnasti-spravy-desna-sky",
  name: "Пухнасті справи (Desna Sky)", category: "pet_store",
  description: "Окремий зоомагазин мережі «Велмарт» у ТРЦ Desna Sky на Троєщині. Відкрився 14 листопада 2026 року. Є товари для котів, собак, гризунів, птахів, риб і рептилій.",
  address: "вул. Оноре де Бальзака, 85, ТРЦ Desna Sky", district: "desnianskyi",
  // Address pin linked by Velmart, not a surveyed shop entrance.
  latitude: 50.5303929, longitude: 30.608298, routeByAddress: true,
  website: desnaSkySource, workingHours: [], isOpen24_7: false,
  services: ["Корми та ласощі", "Іграшки", "Аксесуари", "Гігієна та догляд"],
  animalTypes: ["cat", "dog", "rodent", "bird", "reptile"], tags: ["Троєщина", "Зоомагазин", "Desna Sky"],
  hasSurgery: false, hasUltrasound: false, hasXray: false, hasPharmacy: false,
  emergencyAvailable: false, appointmentRequired: false, deliveryAvailable: false, pickupAvailable: false,
  verified: false, claimed: false, status: "approved", rating: 0,
  createdAt: "2026-11-23", updatedAt: "2026-11-23",
  dataSource: "manual_unverified", verificationStatus: "source_checked",
  lastVerifiedAt: "2026-11-23", verifiedBy: "Ветнір (публічне повідомлення мережі)",
  sourceLabel: "Велмарт · 16.11.2026", sourceUrl: desnaSkySource,
  dataWarning: "Графік, прямий телефон і постійні правила входу з твариною не підтверджено. На мапі позначено адресу ТРЦ, не вхід до магазину.",
};
// Shelters and boarding (1.70). Read at the source on CARE_CHECKED_AT, not
// called: the interface says «Лише за джерелом». Whether a shelter takes new
// animals is quoted from its own site. No hours unless the site states them.
// Points: the shelter's site (SOS) or the outline on OpenStreetMap (the rest).
const CARE_CHECKED_AT = "2026-12-23";
const sat = { open: "11:00", close: "16:00", closed: false };
const carePlace = ({ slug, name, category, description, address, latitude, longitude, phone, website, animalTypes, care, sourceLabel, sourceUrl, dataWarning, ...rest }) => ({
  id: slug, slug, name, category, description, address,
  latitude, longitude, ...(phone ? { phone } : {}), ...(website ? { website } : {}),
  workingHours: [], isOpen24_7: false, services: [], animalTypes, tags: [],
  ...unknownFlags, appointmentRequired: true,
  verified: false, claimed: false, status: "approved", rating: 0,
  createdAt: CARE_CHECKED_AT, updatedAt: CARE_CHECKED_AT,
  dataSource: "manual_unverified", verificationStatus: "source_checked",
  lastVerifiedAt: CARE_CHECKED_AT, verifiedBy: "Ветнір (сайт закладу, без дзвінка)",
  sourceLabel, sourceUrl, dataWarning, care, ...rest,
});
const carePlaces = [
  carePlace({
    slug: "prytulok-sirius-fedorivka", name: "Притулок «Сіріус»", category: "shelter",
    description: "Великий приватний притулок для собак і котів у селі Федорівка на північ від Києва. За словами притулку, тут понад 3000 тварин.",
    address: "с. Федорівка, Вишгородський район, Київська область",
    latitude: 50.87816, longitude: 30.26829, phone: "+380931934069", website: "https://dogcat.com.ua/", email: "dogcat.sirius@gmail.com",
    animalTypes: ["dog", "cat"],
    workingHours: [1, 2, 3, 4, 5].map((day) => ({ day, open: "", close: "", closed: true })).concat([{ day: 6, ...sat }, { day: 0, ...sat }]),
    socialLinks: { instagram: "https://www.instagram.com/sirius.shelter/", facebook: "https://www.facebook.com/Shelter.SIRIUS" },
    care: {
      kind: "shelter", intake: "by_arrangement",
      intakeNote: "Притулок пише, що переповнений. Нові випадки розглядають індивідуально, за попередньою домовленістю.",
      visit: "Відвідування в суботу й неділю, 11:00–16:00. У будні санітарні дні.",
      adoptionPhone: "+380969355915",
      conditions: ["Телефонна розмова до 30 хвилин", "Паспорт і договір", "Дорослі тварини стерилізовані, малюків треба стерилізувати після 6 місяців", "Для кота переноска, для собаки нашийник і повідець", "Не віддають на подарунок і для охорони"],
      outside: "Вишгородський район",
    },
    sourceLabel: "Сайт притулку «Сіріус»", sourceUrl: "https://dogcat.com.ua/contacts",
    dataWarning: "Контакти й правила звірено на сайті притулку, без дзвінка. Точку на мапі взято з OpenStreetMap. Перед поїздкою зателефонуйте.",
  }),
  carePlace({
    slug: "prytulok-sos-pyrohiv", name: "Притулок SOS (Пирогів)", category: "shelter",
    description: "Приватний притулок у Пирогові. За словами притулку, тут понад 1000 собак і 200 котів, їх лікують і стерилізують.",
    address: "вул. Пирогівський шлях, 186", district: "holosiivskyi",
    latitude: 50.331927, longitude: 30.529784, phone: "+380973936468", website: "https://www.sos-shelter.kiev.ua/",
    animalTypes: ["dog", "cat"],
    care: {
      kind: "shelter", intake: "closed",
      intakeNote: "Притулок пише, що переповнений і зараз не може приймати нових тварин.",
      visit: "Лише за домовленістю: спершу зателефонуйте.",
      conditions: ["Взяти тварину безкоштовно", "Тварин лікують і стерилізують"],
    },
    sourceLabel: "Сайт притулку SOS", sourceUrl: "https://www.sos-shelter.kiev.ua/contact-us",
    dataWarning: "Контакти звірено на сайті притулку, без дзвінка. Цей номер — для тих, хто хоче взяти тварину або приїхати.",
  }),
  carePlace({
    slug: "munitsypalnyi-prytulok-nove-zalissia", name: "Муніципальний притулок (Нове Залісся)", category: "shelter",
    description: "Притулок комунального підприємства «Київська міська лікарня ветеринарної медицини». Влітку 2026 року сюди перевезли частину собак із центру адопції на ВДНГ, який закрився.",
    address: "с. Нове Залісся, вул. Студентська, 24, Бучанський район, Київська область",
    latitude: 50.6745, longitude: 29.95797, phone: "+380443666999", animalTypes: ["dog", "cat"],
    verificationStatus: "needs_review", lastVerifiedAt: null, verifiedBy: null,
    openSourceCheck: { checkedAt: CARE_CHECKED_AT, outcome: "unconfirmed", note: "Адресу назвало підприємство в новині від 9 липня 2026 року. Номер узято з каталогу Happy Paw, на сайті підприємства звірити не вдалося.", sourceUrl: "https://kyivschina24.com/news/chekatymut-na-novi-rodyny-v-parkah-u-kyyevi-provodytymut-vyyizni-dni-adopcziyi/" },
    care: {
      kind: "municipal", intake: "unknown",
      intakeNote: "Чи приймають тварин зараз, у джерелах не сказано. Запитайте телефоном.",
      conditions: ["Тварин показують також у клініці на вул. Героїв Енергетиків, 5-А, і на виїзних днях адопції"],
      outside: "Бучанський район",
    },
    sourceLabel: "Новина Kyivschina24 зі слів підприємства, 09.07.2026", sourceUrl: "https://kyivschina24.com/news/chekatymut-na-novi-rodyny-v-parkah-u-kyyevi-provodytymut-vyyizni-dni-adopcziyi/",
    dataWarning: "Номер телефону взято з каталогу Happy Paw і ще не звірено. Перш ніж їхати, зателефонуйте.",
  }),
  carePlace({
    slug: "kotohotel-myr-miau", name: "Котоготель «Мир Мяу»", category: "pet_boarding",
    description: "Готель лише для котів, працює з 2017 року. Є послуга перевезення кота.",
    address: "вул. Гарматна, 29/31", district: "solomianskyi",
    latitude: 50.447763, longitude: 30.43398, phone: "+380991441104", website: "https://murmeow.com.ua/", animalTypes: ["cat"],
    care: {
      kind: "temporary", intake: "unknown",
      intakeNote: "Чи є вільне місце на ваші дати, спитайте телефоном. На цей номер можна писати й у Viber, WhatsApp або Telegram.",
      conditions: ["Лише коти", "Про щеплення й договір спитайте: сторінку з умовами ми прочитати не змогли"],
    },
    sourceLabel: "Сайт котоготелю «Мир Мяу»", sourceUrl: "https://murmeow.com.ua/",
    dataWarning: "Адресу й номер звірено на сайті готелю, без дзвінка. Точку на мапі взято з OpenStreetMap.",
  }),
];
// Answers from phone calls (data/imports/phone-checks.csv), applied per branch
// and per fact; see scripts/phone-checks.mjs. Without the file nothing changes.
const assembled = [...places, ...candidates, desnaSkyStore, ...carePlaces];
const phoneChecks = applyPhoneChecks(assembled, readPhoneChecks(assembled));
for (const entry of phoneChecks.log) console.log(`phone check: ${entry}`);
const all = phoneChecks.places;
const verifiedCount = all.filter((place) => place.verificationStatus === "verified").length;
const sourceCheckedCount = all.filter((place) => place.verificationStatus === "source_checked").length;
const needsReviewCount = all.filter((place) => place.verificationStatus === "needs_review").length;

const banner =
  `// AUTO-GENERATED by scripts/build-verified-places.mjs — manually-curated REAL Kyiv dataset.\n` +
  `// ${verifiedCount} verified + ${sourceCheckedCount} source_checked + ${needsReviewCount} needs_review places.\n` +
  `// emergencyAvailable=true only with a dated phone confirmation (${all.filter((p) => p.emergencyAvailable).length} now).\n` +
  `// Provenance + caveats: docs/DATASET_NOTES.md. Do not edit by hand.\n`;
const out = `${banner}import type { Place } from "@/lib/types";\n\nexport const PLACES: Place[] = ${JSON.stringify(all, null, 2)};\n`;
// `--check` verifies that the committed dataset is exactly what this script
// produces, without writing. Hand edits to places.ts make it fail — put the
// change in this script instead, so the next run cannot silently undo it.
if (process.argv.includes("--check")) {
  if (readFileSync("src/lib/data/places.ts", "utf8") !== out) {
    console.error("src/lib/data/places.ts is out of sync with scripts/build-verified-places.mjs.");
    process.exit(1);
  }
  console.log("places.ts is in sync with the build script.");
  process.exit(0);
}
writeFileSync("src/lib/data/places.ts", out);
console.log(`Wrote ${verifiedCount} verified + ${sourceCheckedCount} source_checked + ${needsReviewCount} needs_review places. Categories:`,
  Object.entries(all.reduce((m, p) => ((m[p.category] = (m[p.category] || 0) + 1), m), {})).map(([k, v]) => `${k}:${v}`).join(", "));
