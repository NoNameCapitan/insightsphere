"use client";

import { DistrictMap3D } from "@/components/DistrictMap3D";
import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import { ALL_ANIMALS, ALL_CATEGORIES, ALL_DISTRICTS, ANIMAL_LABELS, CATEGORY_LABELS, DISTRICT_LABELS } from "@/lib/labels";
import { CONSULT_PLANS, PLAN_NAMES, type ConsultPlan } from "@/lib/partners/branches";
import { isCareCategory } from "@/lib/care/places";
import { wishNote } from "@/lib/partners/automations";
import { isSafeUrl, isValidEmail, isValidPhone } from "@/lib/security/url";
import type { AnimalType, KyivDistrict, PlaceCategory } from "@/lib/types";

const FREE_SOCIAL_CATEGORIES: PlaceCategory[] = ["shelter", "animal_volunteer_help"];
const STEPS = ["Основне", "Підтвердження"];

/** Each step starts at the form itself; on the partner page a whole landing stands above it. */
const toForm = () => (document.getElementById("branch-desk") ?? document.documentElement).scrollIntoView({ block: "start", behavior: "instant" });

export default function NewBranchForm({ initialName, initialPlan="free", initialCategory, wishes=[], onBack }: { initialName: string; /** Set when a reader came to suggest a place of this kind. */ initialCategory?: PlaceCategory; initialPlan?: ConsultPlan; wishes?: string[]; onBack: () => void }) {
  useEffect(() => track("add_place_started"), []);

  const [step, setStep] = useState(1);
  const [name, setName] = useState(initialName);
  const [plan, setPlan] = useState<ConsultPlan>(initialPlan);
  const [sending, setSending] = useState(false);
  const [receipt, setReceipt] = useState("");
  const [category, setCategory] = useState<PlaceCategory>(initialCategory ?? "veterinary_clinic");
  const [visitor, setVisitor] = useState(Boolean(initialCategory));
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [district, setDistrict] = useState<KyivDistrict | "">("");
  const [mapLink, setMapLink] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [phone, setPhone] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [instagram, setInstagram] = useState("");
  const [telegram, setTelegram] = useState("");
  const [services, setServices] = useState("");
  const [animals, setAnimals] = useState<AnimalType[]>([]);
  const [appointmentRequired, setAppt] = useState(false);
  const [deliveryAvailable, setDelivery] = useState(false);
  const [pickupAvailable, setPickup] = useState(false);
  const [representativeConfirmed, setRepConfirmed] = useState(false);
  const [consentModeration, setConsent] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  const field = "w-full rounded-xl border border-brand-100 bg-surface px-3.5 py-3 text-ink outline-none placeholder:text-ink/30 focus:border-brand focus:ring-2 focus:ring-brand/35";
  const labelCls = "mb-1.5 block text-sm font-medium text-ink/75";
  const num = (value: string) => (value.trim() === "" ? undefined : Number(value.replace(",", ".")));
  const mayBeOutside = visitor && isCareCategory(category);
  const isFreeSocial = FREE_SOCIAL_CATEGORIES.includes(category);

  const toggleAnimal = (animal: AnimalType) => {
    setAnimals((current) => current.includes(animal) ? current.filter((item) => item !== animal) : [...current, animal]);
  };

  const stepOneErrors = () => {
    const next: string[] = [];
    if (!name.trim()) next.push("Вкажіть назву організації.");
    if (!address.trim()) next.push("Вкажіть адресу.");
    if (!isValidPhone(phone)) next.push("Перевірте номер телефону.");
    if (!district && !mayBeOutside) next.push("Оберіть район Києва.");
    if (email && !isValidEmail(email)) next.push("Перевірте email.");
    if (website && !isSafeUrl(website)) next.push("Перевірте посилання на сайт.");
    if (instagram && !isSafeUrl(instagram)) next.push("Перевірте посилання Instagram.");
    if (telegram && !isSafeUrl(telegram)) next.push("Перевірте посилання Telegram.");
    if (mapLink && !isSafeUrl(mapLink)) next.push("Перевірте посилання на карту.");

    const latitude = num(lat);
    const longitude = num(lng);
    if ((latitude !== undefined) !== (longitude !== undefined)) next.push("Вкажіть обидві координати або залиште їх порожніми.");
    if (latitude !== undefined && (Number.isNaN(latitude) || latitude < 49 || latitude > 51)) next.push("Широта не відповідає Києву.");
    if (longitude !== undefined && (Number.isNaN(longitude) || longitude < 29 || longitude > 32)) next.push("Довгота не відповідає Києву.");
    return next;
  };

  useEffect(() => {
    const alert=document.getElementById("branch-errors");
    if(errors.length && alert){
      alert.focus({preventScroll:true});
      alert.scrollIntoView({block:"center",behavior:"instant"});
    }
  },[errors]);
  const goNext = () => {
    const nextErrors = step === 1 ? stepOneErrors() : [];
    setErrors(nextErrors);
    if (nextErrors.length) {
      if(email || website || instagram || telegram || mapLink || lat || lng)
        document.querySelectorAll<HTMLDetailsElement>("#branch-extra,#branch-extra details").forEach(el=>{el.open=true;});
      return;
    }
    setStep(2);
    toForm();
  };

  const submit = async () => {
    if (sending) return;
    const nextErrors = stepOneErrors();
    const latitude = num(lat);
    const longitude = num(lng);
    if (!visitor && !representativeConfirmed) nextErrors.push("Підтвердіть, що представляєте заклад.");
    if (!consentModeration) nextErrors.push("Надайте згоду на модерацію даних.");

    setErrors(nextErrors);
    if (nextErrors.length) return;

    const input = {
      name: name.trim(), category, description: description.trim(), address: address.trim(), district,
      latitude, longitude, phone: phone.trim(), email: email.trim() || undefined,
      website: website.trim() || undefined,
      socialLinks: { instagram: instagram.trim() || undefined, telegram: telegram.trim() || undefined },
      services: services.split(",").map((item) => item.trim()).filter(Boolean),
      animalTypes: animals, emergencyAvailable: false, appointmentRequired, deliveryAvailable,
      pickupAvailable, tags: [], contactPerson: contactPerson.trim() || undefined, wishes: wishNote(wishes),
      mapLink: mapLink.trim() || undefined, representativeConfirmed: !visitor && representativeConfirmed, ...(visitor ? { suggestedByVisitor: true } : {}), consentModeration, requestedPlan: visitor || isFreeSocial ? "free" : plan,
    };
    setSending(true);
    try {
      const response = await fetch("/api/submissions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
      const body = await response.json().catch(() => null);
      if (response.status !== 201 || body?.ok !== true || typeof body.id !== "string" || !body.id.trim()) {
        setErrors([response.status === 409 ? "Ця філія вже є в каталозі. Поверніться до пошуку філії." : response.status === 422 ? "Перевірте дані заявки й посилання." : response.status === 429 ? "Забагато запитів. Спробуйте пізніше." : "Сервер не підтвердив прийом. Дані залишаються у формі."]); return;
      }
      setReceipt(body.id);
      track("add_place_submitted", { category }); setDone(true);
      toForm();
    } catch { setErrors(["Немає підтвердження від сервера. Перевірте з’єднання."]); }
    finally { setSending(false); }
  };

  if (done) {
    return (
      <div role="status" tabIndex={-1} ref={el=>{el?.focus();}} className="mx-auto max-w-xl py-6">
        <div className="rounded-3xl border border-brand-100 bg-surface p-6 shadow-card sm:p-8">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-50 text-xl font-bold text-brand">✓</span>
          <h1 className="mt-5 font-display text-3xl font-bold text-ink">Заявку отримано</h1>
          <p className="mt-3 leading-7 text-ink/65">Модератор перевірить контакти, адресу та категорію. Профіль зʼявиться у пошуку після схвалення й перевірки координат. Базове розміщення безкоштовне.</p>
          <div className="mt-6 rounded-2xl bg-brand-50/60 p-4 text-sm leading-6 text-ink/70">Позначку невідкладної або цілодобової допомоги «Ветнір» додає тільки після окремого підтвердження телефоном.</div>
          <p className="mt-4 break-all text-sm text-ink/65">На модерації · Номер: {receipt}</p>
          <Link href="/nearby" className="btn btn-ghost mt-6 w-full">До каталогу</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      <button type="button" onClick={onBack} className="text-sm font-medium text-brand hover:underline">← До пошуку філії</button>
      <h1 className="mt-4 max-w-lg font-display text-3xl font-bold leading-tight text-ink">{visitor ? "Запропонуйте місце" : "Додайте заклад до «Ветнір»"}</h1>
      <p className="mt-3 max-w-lg leading-7 text-ink/60">{visitor ? "Розкажіть, що знаєте. Ми зателефонуємо туди й лише тоді додамо запис." : "Спершу — основні дані філії, потім — перевірка перед надсиланням."}</p>

      <div className="mt-8" aria-label={`Крок ${step} із 2`}>
        <div className="flex items-center gap-2">
          {STEPS.map((label, index) => {
            const number = index + 1;
            const active = number === step;
            const complete = number < step;
            return (
              <div key={label} className="min-w-0 flex-1">
                <div className={`h-1 rounded-full ${number <= step ? "bg-brand" : "bg-brand-100"}`} />
                <p className={`mt-2 truncate text-xs font-medium ${active ? "text-ink" : complete ? "text-brand" : "text-ink/40"}`}>{label}</p>
              </div>
            );
          })}
        </div>
      </div>

      {errors.length > 0 && (
        <div className="mt-6 rounded-2xl border border-emergency/15 bg-emergency-50 p-4 text-sm text-emergency-700" role="alert" id="branch-errors" tabIndex={-1}>
          {errors.map((error) => <p key={error}>{error}</p>)}
        </div>
      )}

      <section className="mt-6 rounded-3xl border border-brand-100 bg-surface p-5 shadow-card sm:p-7">
        {step === 1 && (
          <div className="space-y-5">
            <Check label="Я не представник, просто знаю це місце" on={visitor} set={setVisitor} />
            <div><label className={labelCls} htmlFor="name">Назва закладу *</label><input id="name" className={field} value={name} onChange={(event) => setName(event.target.value)} autoFocus /></div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div><label className={labelCls} htmlFor="category">Категорія</label><select id="category" className={field} value={category} onChange={(event) => setCategory(event.target.value as PlaceCategory)}>{ALL_CATEGORIES.filter((item) => item !== "emergency_vet").map((item) => <option key={item} value={item}>{CATEGORY_LABELS[item]}</option>)}</select></div>
              <div><label className={labelCls} htmlFor="district">Район Києва *</label><select id="district" className={field} value={district} onChange={(event) => setDistrict(event.target.value as KyivDistrict)}><option value="">{mayBeOutside ? "За межами Києва" : "Оберіть район"}</option>{ALL_DISTRICTS.map((item) => <option key={item} value={item}>{DISTRICT_LABELS[item]}</option>)}</select></div>
            </div>
            <details><summary className="cursor-pointer text-sm text-brand">Обрати район на карті</summary><DistrictMap3D allowAll={false} value={district || "all"} onChange={(value) => { if (value !== "all") setDistrict(value); }} /></details>
            {isFreeSocial && <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-700">Для притулків і зоозахисних організацій розміщення безкоштовне.</p>}
            <div><label className={labelCls} htmlFor="address">Адреса *</label><input id="address" className={field} value={address} onChange={(event) => setAddress(event.target.value)} /></div>
            <div><label className={labelCls} htmlFor="phone">Телефон *</label><input id="phone" type="tel" autoComplete="tel" className={field} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+380…" inputMode="tel" /></div>
            <details id="branch-extra" className="rounded-xl border border-brand-100 p-4"><summary className="cursor-pointer text-sm font-semibold text-brand">Послуги, сайт та інші деталі · необов’язково</summary><div className="mt-4 space-y-5">
            <div><label className={labelCls} htmlFor="description">Короткий опис</label><textarea id="description" rows={3} className={field} value={description} onChange={(event) => setDescription(event.target.value)} /></div>
            <div><label className={labelCls} htmlFor="services">Основні послуги</label><input id="services" className={field} value={services} onChange={(event) => setServices(event.target.value)} placeholder="вакцинація, огляд, УЗД" /></div>
            <div>
              <p className={labelCls}>Для яких тварин</p>
              <div className="flex flex-wrap gap-2">{ALL_ANIMALS.map((animal) => <button key={animal} type="button" aria-pressed={animals.includes(animal)} onClick={() => toggleAnimal(animal)} className={`rounded-full border px-3 py-2 text-sm font-medium ${animals.includes(animal) ? "border-brand bg-brand text-white" : "border-brand-100 text-ink/65 hover:border-brand-300"}`}>{ANIMAL_LABELS[animal]}</button>)}</div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className={labelCls} htmlFor="contact">Контактна особа</label><input id="contact" className={field} value={contactPerson} onChange={(event) => setContactPerson(event.target.value)} /></div>
              <div><label className={labelCls} htmlFor="email">Email</label><input id="email" className={field} value={email} onChange={(event) => setEmail(event.target.value)} inputMode="email" /></div>
            </div>
            <div><label className={labelCls} htmlFor="website">Сайт</label><input id="website" className={field} value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://" /></div>
            <details className="rounded-2xl border border-brand-100 p-4">
              <summary className="cursor-pointer text-sm font-semibold text-brand">Додаткові контакти й координати</summary>
              <div className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2"><input className={field} value={instagram} onChange={(event) => setInstagram(event.target.value)} placeholder="Instagram URL" /><input className={field} value={telegram} onChange={(event) => setTelegram(event.target.value)} placeholder="Telegram URL" /></div>
                <input className={field} value={mapLink} onChange={(event) => setMapLink(event.target.value)} placeholder="Посилання Google Maps" />
                <div className="grid grid-cols-2 gap-3"><input className={field} value={lat} onChange={(event) => setLat(event.target.value)} placeholder="Широта" inputMode="decimal" /><input className={field} value={lng} onChange={(event) => setLng(event.target.value)} placeholder="Довгота" inputMode="decimal" /></div>
              </div>
            </details>
            <div className="grid gap-2 sm:grid-cols-3"><Check label="Запис обовʼязковий" on={appointmentRequired} set={setAppt} /><Check label="Доставка" on={deliveryAvailable} set={setDelivery} /><Check label="Самовивіз" on={pickupAvailable} set={setPickup} /></div>
            </div></details>
            <button type="button" className="btn btn-brand w-full" onClick={goNext}>Перевірити заявку</button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-brand-50/55 p-4"><p className="font-semibold text-ink">{name}</p><p className="mt-1 text-sm text-ink/60">{CATEGORY_LABELS[category]} · {district ? DISTRICT_LABELS[district] : "за межами Києва"}</p><p className="mt-1 text-sm text-ink/60">{address} · {phone}</p>
              {[["Послуги",services],["Опис",description],["Тварини",animals.map(a=>ANIMAL_LABELS[a]).join(", ")],["Представник",contactPerson],["Пошта",email],["Сайт",website],["Instagram",instagram],["Telegram",telegram],["Мапа",mapLink],["Координати",lat && lng ? lat + " / " + lng : ""],["Умови",[appointmentRequired && "За записом",deliveryAvailable && "Доставка",pickupAvailable && "Самовивіз"].filter(Boolean).join(", ")]].map(([k,v])=>v.trim() && <p key={k} className="mt-2 text-sm"><strong>{k}</strong> · {v}</p>)}
            </div>
            <p className="text-sm leading-6 text-ink/60">Ми перевіримо дані перед публікацією. Статус 24/7 або невідкладної допомоги не можна заявити самостійно — його підтверджує модератор телефоном.</p>
            <div className="space-y-3 rounded-2xl border border-brand-100 p-4 text-sm">
              {!visitor && <label className="flex items-start gap-3"><input type="checkbox" disabled={sending} className="mt-1" checked={representativeConfirmed} onChange={(event) => setRepConfirmed(event.target.checked)} /><span>Я підтверджую, що представляю цей заклад.</span></label>}
              <label className="flex items-start gap-3"><input type="checkbox" disabled={sending} className="mt-1" checked={consentModeration} onChange={(event) => setConsent(event.target.checked)} /><span>Я погоджуюсь на перевірку та модерацію наданих даних.</span></label>
            </div>
            {!isFreeSocial && !visitor && <details open={initialPlan!=="free"}>
              <summary className="cursor-pointer py-2 text-sm font-semibold">{PLAN_NAMES[plan]} · Змінити план</summary>
              <label className={labelCls}>План для обговорення
              <select disabled={sending} className={field} value={plan} onChange={e => setPlan(e.target.value as ConsultPlan)}>{CONSULT_PLANS.map(id => <option key={id} value={id}>{PLAN_NAMES[id]}</option>)}</select>
            </label></details>}
            <p className="text-sm">Заявка не створює платіж. Базовий профіль безкоштовний.</p>
            <div className="flex gap-3"><button type="button" disabled={sending} className="btn btn-ghost" onClick={() => { setStep(1); setErrors([]); toForm(); }}>Назад</button><button type="button" disabled={sending} className="btn btn-brand flex-1" onClick={() => void submit()}>{sending ? "Надсилаємо…" : "Надіслати на модерацію"}</button></div>
          </div>
        )}
      </section>
    </div>
  );
}

function Check({ label, on, set }: { label: string; on: boolean; set: (value: boolean) => void }) {
  return <label className="flex items-center gap-2 rounded-xl border border-brand-100 px-3 py-2.5 text-sm text-ink/70"><input type="checkbox" checked={on} onChange={(event) => set(event.target.checked)} /><span>{label}</span></label>;
}
