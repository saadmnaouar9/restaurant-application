import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowLeft, ChefHat } from "lucide-react";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { money, num } from "@/lib/format";
import { getLocale } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";
import { PrintButton } from "./print-button";

const L = {
  fr: { receipt: "Reçu", date: "Date", time: "Heure", table: "Table", served: "Servi par", due: "Reste à payer", ref: "Réf.", scan: "Scannez pour voir notre menu", thanks: "Merci de votre visite", qty: "Qté", back: "Retour à la commande" },
  en: { receipt: "Receipt", date: "Date", time: "Time", table: "Table", served: "Served by", due: "Amount due", ref: "Ref.", scan: "Scan to view our menu", thanks: "Thank you for your visit", qty: "Qty", back: "Back to order" },
  ar: { receipt: "إيصال", date: "التاريخ", time: "الوقت", table: "الطاولة", served: "خدمه", due: "المبلغ المتبقي", ref: "المرجع", scan: "امسح لعرض القائمة", thanks: "شكراً لزيارتكم", qty: "الكمية", back: "العودة إلى الطلب" },
} as const;

export default async function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  if (!s) redirect("/login");
  const { id } = await params;
  const o = await db.order.findFirst({ where: { id, restaurantId: s.restaurantId }, include: { items: true, payments: true, table: true, user: true, restaurant: true } });
  if (!o) notFound();
  const locale = await getLocale();
  const tx = L[locale];
  const r = o.restaurant;
  const m = (v: unknown) => money(num(v), r.currency, locale);
  const paid = o.payments.reduce((a, p) => a + num(p.amount), 0);
  const due = Math.max(0, num(o.total) - paid);
  const intl = locale === "ar" ? "ar-MA" : locale === "en" ? "en-GB" : "fr-FR";

  const h = await headers();
  const menuUrl = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}/m/${r.slug}${o.table ? `?table=${o.table.number}` : ""}`;
  const qr = await QRCode.toDataURL(menuUrl, { margin: 1, width: 240, color: { dark: "#0b3226", light: "#ffffff" } });
  const zig = "[background:linear-gradient(-45deg,transparent_6px,#fff_0),linear-gradient(45deg,transparent_6px,#fff_0)] [background-size:12px_12px]";

  return (
    <div className="min-h-screen bg-[radial-gradient(900px_500px_at_50%_-10%,#dff1e8_0%,transparent_60%)] bg-[#e9efec] px-4 py-8 print:bg-white print:p-0">
      <div className="no-print mx-auto mb-5 flex max-w-[22rem] items-center justify-between">
        <Link href={`/orders/${o.id}`} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-muted shadow-sm transition-colors hover:text-brand-600"><ArrowLeft size={15} className="rtl:rotate-180" />{tx.back}</Link>
        <PrintButton label={tr(locale, "common.print")} />
      </div>

      <div className="mx-auto w-[22rem]">
        <div aria-hidden className={`no-print h-3 rotate-180 ${zig}`} />
        <div className="print-area relative bg-white px-6 py-7 text-[12.5px] leading-relaxed text-ink shadow-[0_30px_60px_-30px_rgba(7,42,32,.45)]">
          {/* header */}
          <div className="text-center">
            <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-forest text-white print:border print:border-black print:bg-white print:text-black"><ChefHat size={22} /></span>
            <p className="text-xl font-extrabold tracking-tight">{r.name}</p>
            {r.address && <p className="mt-1 text-[11.5px] text-stone-500">{r.address}</p>}
            {r.phone && <p className="text-[11.5px] text-stone-500">{r.phone}</p>}
            {r.receiptHeader && <p className="mt-2 text-[11.5px] font-medium italic text-stone-600">{r.receiptHeader}</p>}
          </div>

          <div className="my-5 flex items-center justify-between border-y-2 border-dashed border-stone-300 py-3">
            <span className="text-[11px] font-extrabold tracking-[0.25em] text-stone-500 uppercase">{tx.receipt}</span>
            <span className="rounded-lg bg-forest px-2.5 py-1 font-mono text-[13px] font-bold text-white print:border print:border-black print:bg-white print:text-black">{o.code}</span>
          </div>

          {/* meta */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[12px]">
            <div><dt className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">{tx.date}</dt><dd className="font-semibold">{o.createdAt.toLocaleDateString(intl, { day: "2-digit", month: "short", year: "numeric" })}</dd></div>
            <div><dt className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">{tx.time}</dt><dd className="font-semibold">{o.createdAt.toLocaleTimeString(intl, { hour: "2-digit", minute: "2-digit" })}</dd></div>
            <div><dt className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">{tr(locale, `type.${o.type}`)}</dt><dd className="font-semibold">{o.table ? `${tx.table} ${o.table.number}` : "—"}</dd></div>
            <div><dt className="text-[10px] font-bold tracking-wider text-stone-400 uppercase">{tx.served}</dt><dd className="truncate font-semibold">{o.user?.name ?? "—"}</dd></div>
          </dl>

          {/* items */}
          <ul className="mt-5 space-y-3 border-t-2 border-dashed border-stone-300 pt-4">
            {o.items.map((i) => (
              <li key={i.id}>
                <div className="flex items-start justify-between gap-3">
                  <p className="flex-1 font-semibold"><span className="me-2 inline-block min-w-6 rounded-md bg-stone-100 px-1.5 text-center font-mono text-[11px] font-bold print:bg-white print:ring-1 print:ring-black">{i.quantity}×</span>{i.name}</p>
                  <p className="font-mono font-semibold tabular-nums">{m(num(i.unitPrice) * i.quantity)}</p>
                </div>
                {(i.variation || i.modifiers || i.note) && <p className="ps-9 text-[11px] text-stone-500">{[i.variation, i.modifiers, i.note && `“${i.note}”`].filter(Boolean).join(" · ")}</p>}
                {i.quantity > 1 && <p className="ps-9 text-[11px] text-stone-400">{i.quantity} × {m(i.unitPrice)}</p>}
              </li>
            ))}
          </ul>

          {/* totals */}
          <div className="mt-5 space-y-1.5 border-t-2 border-dashed border-stone-300 pt-4">
            <div className="flex justify-between text-stone-500"><span>{tr(locale, "pos.subtotal")}</span><span className="font-mono tabular-nums">{m(o.subtotal)}</span></div>
            {num(o.discount) > 0 && <div className="flex justify-between"><span>{tr(locale, "pos.discount")}</span><span className="font-mono tabular-nums">−{m(o.discount)}</span></div>}
            <div className="flex justify-between text-stone-500"><span>{tr(locale, "pos.tax")} {num(r.taxRate)}%{r.taxInclusive ? " (incl.)" : ""}</span><span className="font-mono tabular-nums">{m(o.tax)}</span></div>
            <div className="!mt-3 flex items-center justify-between rounded-xl bg-paper px-3.5 py-3 ring-1 ring-line print:rounded-none print:bg-white print:ring-0 print:border-y-2 print:border-black">
              <span className="text-sm font-extrabold tracking-wide uppercase">{tr(locale, "common.total")}</span>
              <span className="font-mono text-[19px] font-extrabold tabular-nums">{m(o.total)}</span>
            </div>
          </div>

          {/* payments */}
          <div className="mt-4 space-y-1.5">
            {o.payments.map((p) => (
              <div key={p.id} className="flex justify-between text-[12px]"><span className="text-stone-600">{tr(locale, `pay.${p.method}`)}{p.reference ? ` · ${tx.ref} ${p.reference}` : ""}</span><span className="font-mono font-semibold tabular-nums">{m(p.amount)}</span></div>
            ))}
            {due > 0.001 && <div className="flex justify-between rounded-lg bg-red-50 px-3 py-2 text-[12px] font-bold text-red-600 print:bg-white print:ring-1 print:ring-black print:text-black"><span>{tx.due}</span><span className="font-mono tabular-nums">{m(due)}</span></div>}
          </div>

          {due <= 0.001 && o.payments.length > 0 && (
            <div className="mt-4 flex justify-center"><span aria-hidden className="-rotate-6 rounded-xl border-[3px] border-emerald-600/70 px-4 py-0.5 text-xl font-extrabold tracking-[0.3em] text-emerald-600/70 uppercase print:border-black print:text-black">{tr(locale, "pay.PAID")}</span></div>
          )}

          {/* footer */}
          <div className="mt-6 border-t-2 border-dashed border-stone-300 pt-5 text-center">
            <p className="font-bold">{r.receiptFooter ?? tx.thanks}</p>
            <img src={qr} alt="Menu QR code" width={96} height={96} className="mx-auto mt-4 h-24 w-24" />
            <p className="mt-1.5 text-[10.5px] text-stone-400">{tx.scan}</p>
            <p className="mt-4 text-[9.5px] font-bold tracking-[0.2em] text-stone-300 uppercase">RestoFlow</p>
          </div>
        </div>
        <div aria-hidden className={`no-print h-3 ${zig}`} />
      </div>
    </div>
  );
}
