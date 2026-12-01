import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Banknote, Bike, Ban, BellRing, Check, CheckCheck, Clock, CreditCard, Flame, MapPin, Phone, ShoppingBag, StickyNote, UserRound, UtensilsCrossed } from "lucide-react";
import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { money, num } from "@/lib/format";
import { FoodImage } from "@/components/ui";
import { OrderActions } from "./actions";

const TYPE_ICON = { DINE_IN: UtensilsCrossed, TAKEAWAY: ShoppingBag, DELIVERY: Bike } as const;
const STEPS = [
  { s: "PENDING", icon: Clock }, { s: "PREPARING", icon: Flame }, { s: "READY", icon: BellRing }, { s: "COMPLETED", icon: CheckCheck },
] as const;
const PAY_PILL = { PAID: "bg-white/20 text-white", PARTIAL: "bg-amber-400/90 text-amber-950", UNPAID: "bg-red-500/90 text-white" } as const;

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const s = await requirePage("orders");
  const { id } = await params;
  const o = await db.order.findFirst({
    where: { id, restaurantId: s.restaurantId },
    include: { items: { include: { product: { select: { imageUrl: true } } } }, payments: { orderBy: { createdAt: "asc" } }, table: true, customer: true, user: true, restaurant: true },
  });
  if (!o) notFound();
  const { t, locale } = await getT();
  const m = (v: unknown) => money(num(v), o.restaurant.currency, locale);
  const when = (d: Date | null) => (d ? d.toLocaleTimeString(locale === "ar" ? "ar-MA" : locale === "en" ? "en-GB" : "fr-FR", { hour: "2-digit", minute: "2-digit" }) : null);
  const paid = o.payments.reduce((a, p) => a + num(p.amount), 0);
  const total = num(o.total), due = Math.max(0, total - paid), pct = total ? Math.min(100, (paid / total) * 100) : 100;
  const TypeIcon = TYPE_ICON[o.type];
  const cancelled = o.status === "CANCELLED";
  const stepIdx = STEPS.findIndex((x) => x.s === o.status);
  const stepTime = [when(o.createdAt), null, when(o.readyAt), when(o.completedAt)];
  const who = o.customer?.name ?? o.customerName;
  const phone = o.customer?.phone ?? o.customerPhone;
  const qty = o.items.reduce((a, i) => a + i.quantity, 0);

  return (
    <>
      <Link href="/orders" className="mb-4 inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-muted shadow-sm transition-colors hover:border-brand hover:text-brand-600"><ArrowLeft size={15} className="rtl:rotate-180" />{t("nav.orders")}</Link>

      {/* hero */}
      <section className="hero relative overflow-hidden p-6 md:p-8">
        <div className="pointer-events-none absolute -end-16 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-center gap-4">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-3xl bg-white/15 ring-1 ring-white/20 backdrop-blur"><TypeIcon size={28} /></span>
            <div>
              <p className="text-xs font-bold tracking-widest text-emerald-100/70 uppercase">{t(`type.${o.type}`)}</p>
              <h1 className="text-3xl leading-tight font-extrabold tracking-tight md:text-4xl">{o.code}</h1>
              <p className="mt-1 text-sm text-emerald-100/80">{o.createdAt.toLocaleDateString(locale === "ar" ? "ar-MA" : locale === "en" ? "en-GB" : "fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {when(o.createdAt)}</p>
            </div>
          </div>
          <div className="text-end">
            <p className="text-xs font-bold tracking-widest text-emerald-100/70 uppercase">{t("common.total")}</p>
            <p className="text-4xl font-extrabold tracking-tight tabular-nums md:text-5xl">{m(o.total)}</p>
            <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${PAY_PILL[o.paymentStatus]}`}>{o.paymentStatus === "PAID" && <Check size={12} strokeWidth={3} />}{t(`pay.${o.paymentStatus}`)}</span>
          </div>
        </div>
        <div className="relative mt-6 flex flex-wrap gap-2">
          {[o.table ? `Table ${o.table.number}` : null, who, `${qty} ${qty > 1 ? "items" : "item"}`, o.user ? `Taken by ${o.user.name}` : null].filter(Boolean).map((c) => <span key={String(c)} className="rounded-full bg-white/12 px-3.5 py-1.5 text-sm font-semibold ring-1 ring-white/15 backdrop-blur">{c}</span>)}
        </div>
      </section>

      {/* progress */}
      <section className="card mt-4 p-5 md:p-6">
        {cancelled ? (
          <div className="flex items-center gap-3 text-bad"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-red-50"><Ban size={20} /></span><div><p className="font-bold">{t("status.CANCELLED")}</p><p className="text-sm text-muted">This order was cancelled and stock was returned.</p></div></div>
        ) : (
          <ol className="relative grid grid-cols-4">
            <span aria-hidden className="absolute start-[12.5%] end-[12.5%] top-5 h-1 rounded-full bg-stone-100" />
            <span aria-hidden className="absolute start-[12.5%] top-5 h-1 rounded-full bg-linear-to-r from-brand to-emerald-300 transition-all" style={{ width: `${(Math.max(stepIdx, 0) / 3) * 75}%` }} />
            {STEPS.map((st, i) => {
              const done = i < stepIdx || o.status === "COMPLETED", cur = i === stepIdx && o.status !== "COMPLETED";
              return (
                <li key={st.s} className="relative flex flex-col items-center gap-2 text-center">
                  <span className={`grid h-11 w-11 place-items-center rounded-full ring-4 ring-white transition-all ${done ? "bg-brand text-white" : cur ? "bg-forest text-white shadow-lg shadow-forest/30" : "bg-stone-100 text-stone-400"}`}>{done ? <Check size={20} strokeWidth={3} /> : <st.icon size={19} />}</span>
                  <div><p className={`text-sm font-bold ${done || cur ? "text-ink" : "text-stone-400"}`}>{t(`status.${st.s}`)}</p><p className="text-xs text-muted">{stepTime[i] ?? (cur ? "now" : "—")}</p></div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {/* items */}
        <section className="card overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between border-b border-line px-6 py-4"><h2 className="font-bold">Order details</h2><span className="text-sm text-muted">{qty} {qty > 1 ? "items" : "item"}</span></div>
          <ul className="divide-y divide-line/70">
            {o.items.map((i) => {
              const extras = [i.variation, i.modifiers].filter(Boolean) as string[];
              return (
                <li key={i.id} className="flex items-center gap-4 px-6 py-4">
                  <div className="relative shrink-0"><FoodImage src={i.product?.imageUrl} name={i.name} className="h-16 w-16 rounded-2xl" /><span className="absolute -end-2 -top-2 grid h-6 min-w-6 place-items-center rounded-full bg-forest px-1.5 text-xs font-bold text-white ring-2 ring-white">{i.quantity}</span></div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold leading-tight">{i.name}</p>
                    {(extras.length > 0 || i.note) && <div className="mt-1.5 flex flex-wrap gap-1.5">{extras.map((x) => <span key={x} className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-600">{x}</span>)}{i.note && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold italic text-amber-700">“{i.note}”</span>}</div>}
                    <p className="mt-1 text-xs text-muted">{m(i.unitPrice)} × {i.quantity}</p>
                  </div>
                  <p className="text-lg font-extrabold tabular-nums">{m(num(i.unitPrice) * i.quantity)}</p>
                </li>
              );
            })}
          </ul>
          <div className="space-y-2 border-t border-line bg-paper/70 px-6 py-5 text-sm">
            <div className="flex justify-between text-muted"><span>{t("pos.subtotal")}</span><span className="tabular-nums">{m(o.subtotal)}</span></div>
            {num(o.discount) > 0 && <div className="flex justify-between font-semibold text-ok"><span>{t("pos.discount")}</span><span className="tabular-nums">−{m(o.discount)}</span></div>}
            <div className="flex justify-between text-muted"><span>{t("pos.tax")} {num(o.restaurant.taxRate)}%{o.restaurant.taxInclusive ? " (incl.)" : ""}</span><span className="tabular-nums">{m(o.tax)}</span></div>
            <div className="flex items-end justify-between border-t border-line pt-3"><span className="text-base font-bold">{t("common.total")}</span><span className="text-2xl font-extrabold tabular-nums">{m(o.total)}</span></div>
          </div>
        </section>

        <aside className="space-y-4">
          {/* customer */}
          <section className="card p-5">
            <h3 className="mb-4 font-bold">{t("pos.customer")}</h3>
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-linear-to-br from-brand to-brand-600 text-lg font-bold text-white shadow-md shadow-brand/30">{who ? who.charAt(0).toUpperCase() : <UserRound size={20} />}</span>
              <div className="min-w-0"><p className="truncate font-bold leading-tight">{who ?? "Walk-in customer"}</p>{o.customer && <p className="text-xs text-muted">{o.customer.points} loyalty points</p>}</div>
            </div>
            {(phone || o.deliveryAddress) && (
              <div className="mt-4 space-y-2.5 text-sm">
                {phone && <a href={`tel:${phone}`} className="flex items-center gap-3 text-stone-600 transition-colors hover:text-brand-600"><span className="grid h-8 w-8 place-items-center rounded-xl bg-paper"><Phone size={15} /></span>{phone}</a>}
                {o.deliveryAddress && <p className="flex items-start gap-3 text-stone-600"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-paper"><MapPin size={15} /></span><span className="pt-1 leading-snug">{o.deliveryAddress}</span></p>}
              </div>
            )}
            {o.notes && <p className="mt-4 flex items-start gap-2.5 rounded-2xl bg-amber-50 px-3.5 py-3 text-sm font-medium text-amber-800 ring-1 ring-amber-200"><StickyNote size={16} className="mt-0.5 shrink-0" />{o.notes}</p>}
            {o.user && <p className="mt-4 text-xs text-muted">Taken by <b className="text-ink">{o.user.name}</b></p>}
          </section>

          {/* payments */}
          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between"><h3 className="font-bold">Payments</h3><span className={`text-sm font-extrabold ${due > 0 ? "text-bad" : "text-ok"}`}>{due > 0 ? `${m(due)} due` : "Settled"}</span></div>
            <div className="h-2.5 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-linear-to-r from-brand to-emerald-300" style={{ width: `${pct}%` }} /></div>
            <p className="mt-1.5 text-xs text-muted">{m(paid)} of {m(total)} received</p>
            <ul className="mt-4 space-y-2.5">
              {o.payments.length === 0 && <li className="rounded-2xl bg-paper px-4 py-3 text-sm text-muted">No payment recorded yet</li>}
              {o.payments.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-paper px-3.5 py-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-forest ring-1 ring-line">{p.method === "CARD" ? <CreditCard size={18} /> : <Banknote size={18} />}</span>
                  <div className="min-w-0 flex-1"><p className="text-sm font-bold leading-tight">{t(`pay.${p.method}`)}</p><p className="truncate text-xs text-muted">{when(p.createdAt)}{p.reference ? ` · #${p.reference}` : ""}</p></div>
                  <p className="font-extrabold tabular-nums">{m(p.amount)}</p>
                </li>
              ))}
            </ul>
          </section>

          <OrderActions id={o.id} code={o.code} status={o.status} total={total} paid={paid} />
        </aside>
      </div>
    </>
  );
}
