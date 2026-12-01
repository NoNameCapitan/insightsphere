// Quiet confirmation after key actions (call, route, save). One message at a
// time, announced politely to screen readers. No dependency, no queue drama.

export const FEEDBACK_EVENT = "vetnear:feedback";

export interface FeedbackMessage {
  text: string;
  /** Optional second line, e.g. the phone number when a desktop cannot dial. */
  detail?: string;
}

export function notify(message: FeedbackMessage): void {
  if (typeof window === "undefined" || !message.text.trim()) return;
  window.dispatchEvent(new CustomEvent<FeedbackMessage>(FEEDBACK_EVENT, { detail: message }));
}

const MODE_LABEL = { driving: "авто", transit: "транспорт", walking: "пішки" } as const;

export const feedback = {
  call: (name: string, phone: string) => notify({ text: `Дзвінок у «${name}»`, detail: `Якщо дзвінок не почався, наберіть: ${phone}` }),
  route: (mode: keyof typeof MODE_LABEL) => notify({ text: "Маршрут відкрито в Google Maps", detail: `Спосіб: ${MODE_LABEL[mode]}. Перед виїздом зателефонуйте.` }),
  saved: (saved: boolean) => notify(saved
    ? { text: "Збережено в «Збережені місця»", detail: "Список є лише в цьому браузері." }
    : { text: "Прибрано зі збережених" }),
};
