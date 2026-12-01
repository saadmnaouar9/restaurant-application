"use client";
import { LanguageSwitcher } from "@/components/language-switcher";

export function MenuLang({ locale: _locale }: { locale: string }) {
  void _locale;
  return <LanguageSwitcher mode="menu" tone="dark" />;
}
