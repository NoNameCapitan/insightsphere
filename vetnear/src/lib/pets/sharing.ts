// Family access to a pet card: roles, labels and the rules the interface
// follows. The database enforces the same rules (migration 008); this module
// only decides what to show and what to offer. Pure, shared by client and API.

export type PetRole = "owner" | "editor" | "viewer";
export type MemberRole = Exclude<PetRole, "owner">;

export interface AccessMember { userId: string; email: string | null; role: MemberRole; joinedAt: string }
export interface TransferOffer { toUserId: string; createdAt: string; expiresAt: string }
export interface PetAccess {
  owner: { userId: string; email: string | null };
  members: AccessMember[];
  you: PetRole;
  /** An open hand-over offer; shown to the owner and the recipient only. */
  transfer?: TransferOffer | null;
}
export interface InviteSummary { id: string; role: MemberRole; email: string | null; createdAt: string; expiresAt: string }

export const ROLE_LABEL: Record<PetRole, string> = {
  owner: "Власник",
  editor: "Член сімʼї",
  viewer: "Лише перегляд",
};

export const ROLE_HINT: Record<MemberRole, string> = {
  editor: "Бачить і редагує дані та записи: щеплення, вагу, візити, нагадування.",
  viewer: "Лише бачить картку, нічого не змінює.",
};

export function isMemberRole(value: unknown): value is MemberRole {
  return value === "editor" || value === "viewer";
}

export const canEdit = (role: PetRole | null | undefined) => role === "owner" || role === "editor";
export const canManageAccess = (role: PetRole | null | undefined) => role === "owner";
export const canDelete = (role: PetRole | null | undefined) => role === "owner";

/** Optional e-mail binding for an invite: lower-cased, or null if empty; undefined when invalid. */
export function normalizeInviteEmail(value: unknown): string | null | undefined {
  if (value === null || value === undefined || (typeof value === "string" && !value.trim())) return null;
  if (typeof value !== "string") return undefined;
  const email = value.trim().toLowerCase();
  return email.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined;
}

export const INVITE_ERRORS: Record<string, string> = {
  not_found: "Запрошення не знайдено. Попросіть власника надіслати нове посилання.",
  revoked: "Власник скасував це запрошення.",
  used: "Цим запрошенням уже скористалися. Кожне посилання працює один раз.",
  expired: "Термін дії запрошення минув (7 днів). Попросіть нове.",
  own: "Це ваша власна медкартка.",
  email_mismatch: "Це запрошення для іншої адреси. Увійдіть з тим email, який вказав власник.",
  member_limit: "До цієї картки вже має доступ максимальна кількість людей.",
  unauthorized: "Увійдіть, щоб прийняти запрошення.",
};

export function inviteErrorText(code: unknown): string {
  return (typeof code === "string" && INVITE_ERRORS[code]) || "Не вдалося прийняти запрошення. Спробуйте ще раз.";
}

export const TRANSFER_ERRORS: Record<string, string> = {
  not_found: "Пропозиції вже немає: власник її скасував або змінився склад сімʼї.",
  expired: "Термін пропозиції минув (7 днів). Попросіть власника запропонувати знову.",
  id_clash: "У вашому акаунті вже є картка з тим самим внутрішнім номером, тож прийняти цю не вийде.",
  pet_limit: "У вашому акаунті вже 20 карток — це максимум. Звільніть місце й спробуйте знову.",
  unauthorized: "Увійдіть, щоб прийняти картку.",
};

export function transferErrorText(code: unknown): string {
  return (typeof code === "string" && TRANSFER_ERRORS[code]) || "Не вдалося завершити передачу. Спробуйте ще раз.";
}

/** Shows an address in a family list without printing it whole to everyone nearby. */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return "без адреси";
  const [name, domain] = email.split("@");
  if (!domain) return email;
  return `${name.slice(0, 2)}${name.length > 2 ? "…" : ""}@${domain}`;
}
