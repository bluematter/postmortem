// SMS length math, shared by the composer and flow editor.
const GSM =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXT = "^{}\\[~]|€\f";

export type SmsLength = { encoding: "GSM-7" | "UCS-2"; chars: number; segments: number; perSegment: number; limit: number; mms: boolean };

export function smsLength(text: string, hasMedia = false): SmsLength {
  let gsm = true;
  let units = 0;
  for (const ch of text) {
    if (GSM.includes(ch)) units += 1;
    else if (GSM_EXT.includes(ch)) units += 2;
    else {
      gsm = false;
      break;
    }
  }
  if (!gsm) units = [...text].reduce((n, ch) => n + (ch.codePointAt(0)! > 0xffff ? 2 : 1), 0);
  if (hasMedia) return { encoding: gsm ? "GSM-7" : "UCS-2", chars: units, segments: 1, perSegment: 1600, limit: 1600, mms: true };
  const single = gsm ? 160 : 70;
  const multi = gsm ? 153 : 67;
  const segments = units === 0 ? 0 : units <= single ? 1 : Math.ceil(units / multi);
  return { encoding: gsm ? "GSM-7" : "UCS-2", chars: units, segments, perSegment: segments > 1 ? multi : single, limit: segments > 1 ? segments * multi : single, mms: false };
}

// Same rule the dispatcher uses (send.ts withOptOutFooter), kept client safe.
export const OPT_OUT_FOOTER = "Reply STOP to opt out";
export const withFooter = (b: string) => (/\bstop\b/i.test(b) ? b : `${b}\n${OPT_OUT_FOOTER}`);

export const SAMPLE_VARS: Record<string, string> = { first_name: "Maya", cart_url: "nbcoffee.co/c/8hq2x" };
export const fillSample = (b: string, vars = SAMPLE_VARS) => b.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");
