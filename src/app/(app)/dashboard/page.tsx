import { Banknote, Bike, ChefHat, ChevronRight, CircleDashed, CircleDollarSign, CreditCard, Flame, Receipt, ShoppingBag, Table2, Timer, Trophy, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { dashboardData } from "@/lib/stats";
import { getT } from "@/lib/i18n-server";
import { money, timeAgo } from "@/lib/format";
import { db } from "@/lib/db";
import { PageHeader, Stat, StatusBadge, Empty, FoodImage } from "@/components/ui";
import { BarsChart } from "@/components/charts";
import { OrdersOverview, RevenueAnalytics } from "@/components/dashboard-widgets";

const ST = {
  PENDING: { pill: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500" }, PREPARING: { pill: "bg-teal-50 text-teal-700 ring-teal-200", dot: "bg-teal-500" },
  READY: { pill: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-brand" }, COMPLETED: { pill: "bg-slate-100 text-slate-600 ring-slate-200", dot: "bg-slate-400" },
  CANCELLED: { pill: "bg-red-50 text-red-600 ring-red-200", dot: "bg-red-500" },
} as const;
const PAY = { PAID: "bg-emerald-50 text-emerald-700 ring-emerald-200", PARTIAL: "bg-amber-50 text-amber-700 ring-amber-200", UNPAID: "bg-white text-red-500 ring-red-200" } as const;
const TYPE_ICON = { DINE_IN: UtensilsCrossed, TAKEAWAY: ShoppingBag, DELIVERY: Bike } as const;

function Bar({ label, value, display, hint }: { label: string; value: number; display: string; hint: string }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-sm"><span className="font-semibold">{label}</span><span className="font-bold text-brand-600">{display}</span></div>
      <div className="h-2.5 overflow-hidden rounded-full bg-emerald-50"><div className="h-full rounded-full bg-linear-to-r from-brand to-emerald-300" style={{ width: `${Math.max(3, Math.min(100, value))}%` }} /></div>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </div>
  );
}

export default async function Dashboard() {
  const s = await requirePage("dashboard");
  const { t, locale } = await getT();
  const cur = (await db.restaurant.findUnique({ where: { id: s.restaurantId }, select: { currency: true } }))?.currency ?? "MAD";
  const m = (v: number) => money(v, cur, locale);
  const d = await dashboardData(s.restaurantId);
  const maxQty = Math.max(1, ...d.top.map((x) => x.qty));
  const k = d.kpi;

  return (
    <>
      <PageHeader title={t("dash.title")} sub={`${t("dash.welcome")}, ${s.name.split(" ")[0]} 👋`}>
        <Link href="/pos" className="btn btn-primary">{t("nav.pos")}</Link>
        <Link href="/reports" className="btn btn-ghost">{t("nav.reports")}</Link>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat featured label={t("dash.today")} value={m(d.todayRevenue)} delta={d.revenueDelta} hint="vs yesterday" icon={<CircleDollarSign size={22} />} />
        <Stat label={t("dash.orders")} value={String(d.orderCount)} delta={d.ordersDelta} hint={`${d.todayOrders} today`} icon={<ShoppingBag size={22} />} />
        <Stat label={t("dash.avg")} value={m(d.avg)} hint={`${m(d.totalSales)} total`} icon={<Receipt size={22} />} tone="terra" />
        <Stat label="Active tables" value={`${d.activeTables} / ${d.totalTables}`} hint={`${Math.round(k.occupancy)}% occupancy`} icon={<Table2 size={22} />} tone="green" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <RevenueAnalytics data={d.chart} />
        <section className="card p-6">
          <h2 className="font-bold">Orders overview</h2><p className="mb-5 text-xs text-muted">{t("dash.status")} · 7d</p>
          {d.status.length ? <OrdersOverview items={d.status.map((x) => ({ status: x.status, label: t(`status.${x.status}`), value: x.count }))} /> : <Empty />}
        </section>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <section className="card p-6 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between"><div className="flex items-center gap-2"><Trophy size={18} className="text-brand" /><h2 className="font-bold">{t("dash.popular")}</h2></div><span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-muted">30 days</span></div>
          {d.top.length ? (
            <ol className="space-y-2">
              {d.top.map((x, i) => (
                <li key={x.name} className={`flex items-center gap-3.5 rounded-2xl p-3 transition-colors ${i === 0 ? "bg-linear-to-r from-brand-50 to-white ring-1 ring-brand/25" : "hover:bg-paper"}`}>
                  <div className="relative shrink-0">
                    <FoodImage src={x.imageUrl} name={x.name} className="h-14 w-14 rounded-2xl" />
                    <span className={`absolute -start-2 -top-2 grid h-6 w-6 place-items-center rounded-full text-[11px] font-extrabold text-white ring-2 ring-white ${i === 0 ? "bg-brand" : "bg-forest"}`}>{i + 1}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2"><p className="truncate font-bold leading-tight">{x.name}</p><p className="shrink-0 text-sm font-extrabold text-brand-600 tabular-nums">{x.qty}<span className="text-xs font-semibold text-muted"> sold</span></p></div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-linear-to-r from-brand to-emerald-300" style={{ width: `${(x.qty / maxQty) * 100}%` }} /></div>
                    <p className="mt-1.5 text-xs text-muted tabular-nums">{m(x.revenue)} revenue</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : <Empty />}
        </section>

        <section className="card overflow-hidden xl:col-span-3">
          <div className="flex items-center justify-between p-6 pb-3"><h2 className="font-bold">Recent transactions</h2><Link href="/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline">{t("nav.orders")}<ChevronRight size={15} className="rtl:rotate-180" /></Link></div>
          {d.recent.length === 0 ? <Empty /> : (
            <ul className="divide-y divide-line/70">
              {d.recent.map((o) => {
                const c = ST[o.status as keyof typeof ST], Icon = TYPE_ICON[o.type as keyof typeof TYPE_ICON];
                return (
                  <li key={o.id}>
                    <Link href={`/orders/${o.id}`} className="group flex items-center gap-4 px-6 py-3.5 transition-colors hover:bg-paper/80">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-paper text-forest ring-1 ring-line transition-colors group-hover:bg-white"><Icon size={19} /></span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 font-extrabold leading-tight">{o.code}{o.table && <span className="rounded-md bg-forest px-1.5 py-0.5 text-[10px] font-bold text-white">T{o.table}</span>}</p>
                        <p className="truncate text-xs text-muted">{t(`type.${o.type}`)} · {o.items} item{o.items > 1 ? "s" : ""} · {timeAgo(o.createdAt)}</p>
                      </div>
                      <div className="hidden items-center gap-1.5 sm:flex">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${c.pill}`}><span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />{t(`status.${o.status}`)}</span>
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${PAY[o.paymentStatus as keyof typeof PAY]}`}>{o.method === "CARD" ? <CreditCard size={12} /> : o.method === "CASH" ? <Banknote size={12} /> : <CircleDashed size={12} />}{t(`pay.${o.paymentStatus}`)}</span>
                      </div>
                      <p className="w-28 shrink-0 text-end text-base font-extrabold tabular-nums">{m(o.total)}</p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <section className="card p-6">
          <div className="mb-4 flex items-center justify-between"><div className="flex items-center gap-2"><ChefHat size={18} className="text-brand" /><h2 className="font-bold">Kitchen activity</h2></div><Link href="/kitchen" className="text-sm font-semibold text-brand-600 hover:underline">→</Link></div>
          {d.kitchen.length === 0 ? <Empty text="Kitchen is clear" icon={<ChefHat size={26} />} /> : (
            <ul className="space-y-2.5">
              {d.kitchen.map((o) => (
                <li key={o.id} className="flex items-center justify-between rounded-xl bg-paper px-3.5 py-2.5 text-sm">
                  <div><b>{o.code}</b><span className="ms-2 text-xs text-muted">{o.table ? `T${o.table} · ` : ""}{o.items} items</span></div>
                  <div className="flex items-center gap-2"><span className="text-xs tabular-nums text-muted">{timeAgo(o.createdAt)}</span><StatusBadge status={o.status} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card space-y-5 p-6">
          <div className="flex items-center gap-2"><Timer size={18} className="text-brand" /><h2 className="font-bold">Performance indicators</h2></div>
          <Bar label="Table occupancy" value={k.occupancy} display={`${Math.round(k.occupancy)}%`} hint={`${d.activeTables} of ${d.totalTables} tables in service`} />
          <Bar label="Order completion" value={k.completion} display={`${Math.round(k.completion)}%`} hint="completed vs cancelled · 7 days" />
          <Bar label="Avg. prep time" value={100 - Math.min(100, (k.prepMin / 40) * 100)} display={`${k.prepMin.toFixed(0)} min`} hint="order to ready · target under 20 min" />
          <Bar label="Card payments" value={k.cardShare} display={`${Math.round(k.cardShare)}%`} hint="share of payment value · 7 days" />
        </section>
        <section className="card p-6">
          <h2 className="font-bold">Orders per day</h2><p className="mb-2 text-xs text-muted">paid orders · 14 days</p>
          <BarsChart data={d.chart.map((c) => ({ label: c.label, orders: c.orders }))} x="label" y="orders" fmtY={false} />
        </section>
      </div>
    </>
  );
}
