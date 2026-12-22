/** Text only. Links, logging and deduplication use the original value. */
export function displayPhone(phone: string) {
  return phone.replace(/^\+380(\d{2})(\d{3})(\d{2})(\d{2})$/, "+380 $1 $2 $3 $4");
}
