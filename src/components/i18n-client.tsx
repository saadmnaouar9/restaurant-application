"use client";
import { createContext, useContext } from "react";
import { tr, type Locale } from "@/lib/i18n";
import { money } from "@/lib/format";

type Ctx = { locale: Locale; currency: string };
const C = createContext<Ctx>({ locale: "fr", currency: "MAD" });

export const AppProvider = ({ locale, currency, children }: Ctx & { children: React.ReactNode }) => (
  <C.Provider value={{ locale, currency }}>{children}</C.Provider>
);

export function useT() {
  const { locale, currency } = useContext(C);
  return { locale, currency, t: (k: string) => tr(locale, k), fmt: (v: number) => money(v, currency, locale) };
}
