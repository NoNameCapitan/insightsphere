// What makes each service itself (1.69): its object, its light and the one
// question worth asking by phone. One table for the home tiles, the list's
// scene and the rows, so a kind looks the same wherever it is met.
import type { PlaceCategory } from "@/lib/types";

export type PropName = "clinic" | "pharmacy" | "store" | "grooming" | "boarding" | "shelter" | "urgent" | "partners" | "all";

export interface KindLook {
  prop: PropName;
  title: string;
  /** What is here, and what to ask before leaving home. */
  line: string;
}

const ALL: KindLook = { prop: "all", title: "Місця поруч", line: "Оберіть послугу або район. Перед виїздом зателефонуйте." };

const LOOKS: Partial<Record<PlaceCategory, KindLook>> = {
  veterinary_clinic: { prop: "clinic", title: "Ветклініки", line: "Огляд, щеплення, аналізи. Спитайте телефоном, чи приймає лікар." },
  emergency_vet: { prop: "urgent", title: "Невідкладна допомога", line: "Спершу дзвінок: клініка скаже, чи прийме зараз." },
  vet_pharmacy: { prop: "pharmacy", title: "Ветаптеки", line: "Ліки й засоби догляду. Назвіть препарат і спитайте, чи він є." },
  pet_store: { prop: "store", title: "Зоомагазини", line: "Корм, наповнювач, повідці. Потрібну марку краще уточнити дзвінком." },
  grooming: { prop: "grooming", title: "Грумінг", line: "Стрижка, купання, кігті. Для запису назвіть породу й вагу." },
  pet_boarding: { prop: "boarding", title: "Перетримка", line: "Нічліг, поки вас немає. Спитайте про договір і потрібні щеплення." },
  shelter: { prop: "shelter", title: "Притулки", line: "Тварини, які чекають на дім. Про візит домовтеся заздалегідь." },
  animal_volunteer_help: { prop: "shelter", title: "Зоозахист", line: "Волонтери й фонди. Спершу напишіть або зателефонуйте." },
};

export function kindLook(category: PlaceCategory | "all"): KindLook {
  return category === "all" ? ALL : LOOKS[category] ?? ALL;
}
