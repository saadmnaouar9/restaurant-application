export const num = (d: unknown) => Number(d ?? 0);
export function money(v: number, currency = "MAD", locale = "fr") {
  const loc = locale === "ar" ? "ar-MA" : locale === "en" ? "en-US" : "fr-MA";
  try { return new Intl.NumberFormat(loc, { style: "currency", currency, maximumFractionDigits: 2 }).format(v); }
  catch { return `${v.toFixed(2)} ${currency}`; }
}
export const CURRENCIES = ["MAD", "EUR", "USD", "GBP", "AED", "SAR", "CAD"];
export function timeAgo(d: Date | string) {
  const m = Math.floor((Date.now() - new Date(d).getTime()) / 60000);
  if (m < 1) return "<1 min";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} h` : `${Math.floor(h / 24)} d`;
}
