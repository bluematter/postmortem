// Normalizes to E.164. Bare 10 digit numbers are treated as US/Canada.
export function normalizePhone(input: string): string | null {
  const raw = (input || "").trim();
  const digits = raw.replace(/[^\d]/g, "");
  if (raw.startsWith("+")) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}

export function maskPhone(phone: string) {
  return phone.length > 6 ? `${phone.slice(0, -4).replace(/\d/g, "*")}${phone.slice(-4)}` : phone;
}
