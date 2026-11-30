import { config } from "./config";

export function localHour(date: Date, timeZone: string): number {
  try {
    const h = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(date);
    return Number(h);
  } catch {
    return localHour(date, config.defaultTimezone);
  }
}

export function inQuietHours(date: Date, timeZone: string, start = config.quietStart, end = config.quietEnd) {
  const h = localHour(date, timeZone);
  if (start === end) return false;
  return start > end ? h >= start || h < end : h >= start && h < end;
}

// Next moment (15 minute steps) that is outside quiet hours for this timezone.
export function nextAllowedTime(from: Date, timeZone: string): Date {
  let t = new Date(from);
  for (let i = 0; i < 24 * 4 + 1 && inQuietHours(t, timeZone); i++) {
    t = new Date(t.getTime() + 15 * 60 * 1000);
  }
  return t;
}

export const nowIso = () => new Date().toISOString();
