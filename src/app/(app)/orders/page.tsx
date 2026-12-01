import Link from "next/link";
import { Bike, Check, ChevronRight, CircleDashed, Clock, Flame, BellRing, CheckCheck, Ban, ListFilter, Search, ShoppingBag, UtensilsCrossed, X } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n-server";
import { money, num, timeAgo } from "@/lib/format";
import { Empty, PageHeader } from "@/components/ui";

const STATUSES = ["PENDING", "PREPARING", "READY", "COMPLETED", "CANCELLED"] as const;
const TYPES = ["DINE_IN", "TAKEAWAY", "DELIVERY"] as const;
const ST = {
  PENDING: { icon: Clock, tile: "bg-amber-50 text-amber-700", pill: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500", ring: "ring-amber-400" },
  PREPARING: { icon: Flame, tile: "bg-teal-50 text-teal-700", pill: "bg-teal-50 text-teal-700 ring-teal-200", dot: "bg-teal-500", ring: "ring-teal-400" },
  READY: { icon: BellRing, tile: "bg-emerald-50 text-emerald-700", pill: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-brand", ring: "ring-brand" },
  COMPLETED: { icon: CheckCheck, tile: "bg-slate-100 text-slate-600", pill: "bg-slate-100 text-slate-600 ring-slate-200", dot: "bg-slate-400", ring: "ring-slate-400" },
  CANCELLED: { icon: Ban, tile: "bg-red-50 text-red-600", pill: "bg-red-50 text-red-600 ring-red-200", dot: "bg-red-500", ring: "ring-red-400" },
} as const;
const TYPE_ICON = { DINE_IN: UtensilsCrossed, TAKEAWAY: ShoppingBag, DELIVERY: Bike } as const;
const PAY = {
  PAID: "bg-emerald-50 text-emerald-700 ring-emerald-200", PARTIAL: "bg-amber-50 text-amber-700 ring-amber-200", UNPAID: "bg-white text-red-500 ring-red-200",
} as const;

export default async function Orders({ searchParams }: { searchParams: Promise<{ status?: string; type?: string; q?: string }> }) {
  const s = await requirePage("orders");
  const { t, locale } = await getT();
  const sp = await searchParams;
  const R = s.restaurantId;
  const rest = await db.restaurant.findUniqueOrThrow({ where: { id: R }, select: { currency: true } });
  const status = (STATUSES as readonly string[]).includes(sp.status ?? "") ? sp.status! : undefined;
  const type = (TYPES as readonly string[]).includes(sp.type ?? "") ? sp.type! : undefined;

  const where: Prisma.OrderWhereInput = { restaurantId: R };
  if (status) where.status = status as never;
  if (type) where.type = type as never;
  if (sp.q) where.OR = [{ code: { contains: sp.q, mode: "insensitive" } }, { customerName: { contains: sp.q, mode: "insensitive" } }, { customerPhone: { contains: sp.q } }, { customer: { name: { contains: sp.q, mode: "insensitive" } } }];

  const [orders, counts] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: { table: true, customer: true, items: { select: { name: true, quantity: true } } } }),
    db.order.groupBy({ by: ["status"], where: { restaurantId: R, ...(type ? { type: type as never } : {}) }, _count: true }),
  ]);
  const count = (st: string) => counts.find((c) => c.status === st)?._count ?? 0;
  const total = counts.reduce((a, c) => a + c._count, 0);
  const href = (k: "status" | "type", v?: string) => { const p = new URLSearchParams(); const next = { status, type, q: sp.q, [k]: v } as Record<string, string | undefined>; for (const [a, b] of Object.entries(next)) if (b) p.set(a, b); const q = p.toString(); return `/orders${q ? `?${q}` : ""}`; };
  const m = (v: unknown) => money(num(v), rest.currency, locale);

  return (
    <>
      <PageHeader title={t("nav.orders")} sub={`${total} orders${type ? ` · ${t(`type.${type}`)}` : ""}`}>
        <form action="/orders" className="relative">
          {status && <input type="hidden" name="status" value={status} />}{type && <input type="hidden" name="type" value={type} />}
          <Search size={16} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={sp.q} placeholder={t("common.search")} className="h-11 w-64 rounded-full border border-line bg-white ps-11 pe-10 text-sm shadow-sm outline-none transition placeholder:text-stone-400 focus:border-brand focus:ring-4 focus:ring-brand/15" />
          {sp.q && <Link href={href("status", status).replace(/[?&]q=[^&]*/, "")} aria-label="Clear" className="absolute end-3 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-paper hover:text-ink"><X size={14} /></Link>}
        </form>
      </PageHeader>

      {/* status filter cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Link href={href("status")} className={`card flex items-center gap-3 p-4 hover:-translate-y-0.5 hover:shadow-lg ${!status ? "ring-2 ring-forest" : ""}`}>
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-forest text-white"><ListFilter size={20} /></span>
          <div><p className="text-2xl leading-none font-extrabold">{total}</p><p className="mt-1 text-xs font-semibold text-muted">All</p></div>
        </Link>
        {STATUSES.map((st) => {
          const c = ST[st], on = status === st;
          return (
            <Link key={st} href={href("status", on ? undefined : st)} className={`card flex items-center gap-3 p-4 hover:-translate-y-0.5 hover:shadow-lg ${on ? `ring-2 ${c.ring}` : ""}`}>
              <span className={`grid h-11 w-11 place-items-center rounded-2xl ${c.tile}`}><c.icon size={20} /></span>
              <div className="min-w-0"><p className="text-2xl leading-none font-extrabold">{count(st)}</p><p className="mt-1 truncate text-xs font-semibold text-muted">{t(`status.${st}`)}</p></div>
            </Link>
          );
        })}
      </div>

      {/* type filter */}
      <div className="mt-4 mb-3 inline-flex gap-1 rounded-2xl border border-line bg-white p-1 shadow-sm">
        {TYPES.map((x) => {
          const Icon = TYPE_ICON[x], on = type === x;
          return <Link key={x} href={href("type", on ? undefined : x)} className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${on ? "bg-forest text-white shadow" : "text-muted hover:bg-paper"}`}><Icon size={16} />{t(`type.${x}`)}</Link>;
        })}
      </div>

      <div className="card overflow-hidden">
        {orders.length === 0 ? <Empty text="No order matches your filters" /> : (
          <>
            <div className="hidden grid-cols-[1.35fr_1.2fr_.55fr_1.7fr_1.35fr_.9fr_1.5rem] items-center gap-4 border-b border-line bg-paper/70 px-5 py-3 text-[11px] font-bold tracking-wide text-muted uppercase lg:grid">
              <span>Order</span><span>{t("pos.customer")}</span><span>{t("pos.table")}</span><span>Items</span><span>{t("common.status")}</span><span className="text-end">{t("common.total")}</span><span />
            </div>
            <ul className="divide-y divide-line/70">
              {orders.map((o) => {
                const c = ST[o.status], Icon = TYPE_ICON[o.type], who = o.customer?.name ?? o.customerName;
                const first = o.items.slice(0, 2).map((i) => `${i.quantity}× ${i.name}`), more = o.items.length - first.length;
                return (
                  <li key={o.id}>
                    <Link href={`/orders/${o.id}`} className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-paper/80 lg:grid-cols-[1.35fr_1.2fr_.55fr_1.7fr_1.35fr_.9fr_1.5rem]">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-paper text-forest ring-1 ring-line transition-colors group-hover:bg-white"><Icon size={19} /></span>
                        <div className="min-w-0"><p className="font-extrabold leading-tight">{o.code}</p><p className="truncate text-xs text-muted">{t(`type.${o.type}`)} · {timeAgo(o.createdAt)}</p></div>
                      </div>
                      <div className="hidden min-w-0 items-center gap-2.5 lg:flex">
                        {who ? <><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-600">{who.charAt(0).toUpperCase()}</span><span className="truncate text-sm font-semibold">{who}</span></> : <span className="text-sm text-stone-300">Walk-in</span>}
                      </div>
                      <div className="hidden lg:block">{o.table ? <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-forest px-2 text-xs font-bold text-white">T{o.table.number}</span> : <span className="text-stone-300">—</span>}</div>
                      <p className="hidden min-w-0 truncate text-sm text-stone-600 lg:block">{first.join(", ")}{more > 0 && <span className="ms-1.5 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-500">+{more}</span>}</p>
                      <div className="col-span-2 flex flex-wrap items-center gap-1.5 lg:col-span-1">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${c.pill}`}><span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />{t(`status.${o.status}`)}</span>
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${PAY[o.paymentStatus]}`}>{o.paymentStatus === "PAID" ? <Check size={12} strokeWidth={3} /> : <CircleDashed size={12} />}{t(`pay.${o.paymentStatus}`)}</span>
                      </div>
                      <p className="row-start-1 col-start-2 text-end text-base font-extrabold tabular-nums lg:row-auto lg:col-auto">{m(o.total)}</p>
                      <ChevronRight size={18} className="hidden text-stone-300 transition-all group-hover:translate-x-0.5 group-hover:text-brand-600 lg:block rtl:rotate-180" />
                    </Link>
                  </li>
                );
              })}
            </ul>
            {orders.length >= 100 && <p className="border-t border-line px-5 py-3 text-center text-xs text-muted">Showing the 100 most recent orders — use search or filters to narrow down.</p>}
          </>
        )}
      </div>
    </>
  );
}
