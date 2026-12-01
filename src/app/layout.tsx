import type { Metadata, Viewport } from "next";
import { Cairo, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { getLocale } from "@/lib/i18n-server";
import { isRtl } from "@/lib/i18n";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { AppProvider } from "@/components/i18n-client";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-cairo" });

export const metadata: Metadata = { title: "RestoFlow — Restaurant OS", description: "All-in-one restaurant management platform" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const s = await getSession();
  const currency = s ? (await db.restaurant.findUnique({ where: { id: s.restaurantId }, select: { currency: true } }))?.currency ?? "MAD" : "MAD";
  return (
    <html lang={locale} dir={isRtl(locale) ? "rtl" : "ltr"} className={`${jakarta.variable} ${cairo.variable}`}>
      <body className="min-h-screen antialiased bg-forest">
        <AppProvider locale={locale} currency={currency}>{children}</AppProvider>
      </body>
    </html>
  );
}
