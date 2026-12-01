import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { num } from "@/lib/format";
import { SettingsClient } from "./client";

export default async function Settings() {
  const s = await requirePage("settings");
  const r = await db.restaurant.findUniqueOrThrow({ where: { id: s.restaurantId } });
  return (
    <SettingsClient
      init={{
        name: r.name, phone: r.phone ?? "", email: r.email ?? "", address: r.address ?? "", city: r.city ?? "", logoUrl: r.logoUrl ?? "",
        primaryColor: r.primaryColor, currency: r.currency, taxRate: num(r.taxRate), taxInclusive: r.taxInclusive, defaultLocale: r.defaultLocale as "fr" | "ar" | "en",
        receiptHeader: r.receiptHeader ?? "", receiptFooter: r.receiptFooter ?? "", loyaltyRate: r.loyaltyRate,
        openingHours: r.openingHours as Record<string, { open: string; close: string; closed: boolean }>,
      }}
    />
  );
}
