import { cookies } from "next/headers";
import { tr, type Locale } from "./i18n";

export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get("rf_locale")?.value;
  return v === "ar" || v === "en" || v === "fr" ? v : "fr";
}
export async function getT() {
  const locale = await getLocale();
  return { locale, t: (k: string) => tr(locale, k) };
}
