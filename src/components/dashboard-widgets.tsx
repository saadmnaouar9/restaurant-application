"use client";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TrendingDown, TrendingUp } from "lucide-react";
import { useT } from "./i18n-client";
import { cx } from "./ui";

type Day = { date: string; label: string; revenue: number; orders: number };
const INTL = { fr: "fr-FR", en: "en-GB", ar: "ar-MA" } as const;

/** Revenue card: headline figure, 7 / 14 day switch, average line, best-day marker and a rich tooltip. */
export function RevenueAnalytics({ data }: { data: Day[] }) {
  const { fmt, locale } = useT();
  const [range, setRange] = useState<7 | 14>(14);
  const intl = INTL[locale];
  const fmtDate = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intl, o).format(new Date(iso + "T00:00:00"));

  const s = useMemo(() => {
    const cur = data.slice(-range), prev = range === 7 ? data.slice(-14, -7) : [];
    const total = cur.reduce((a, d) => a + d.revenue, 0), orders = cur.reduce((a, d) => a + d.orders, 0);
    const prevTotal = prev.reduce((a, d) => a + d.revenue, 0);
    const best = cur.reduce((b, d) => (d.revenue > b.revenue ? d : b), cur[0]);
    return { cur, total, orders, avg: total / Math.max(cur.length, 1), best, delta: prevTotal ? ((total - prevTotal) / prevTotal) * 100 : null };
  }, [data, range]);

  const Tip = ({ active, payload }: { active?: boolean; payload?: { payload: Day }[] }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return (
      <div className="rounded-2xl border border-line bg-white px-4 py-3 shadow-[0_18px_40px_-18px_rgba(7,42,32,.45)]">
        <p className="text-xs font-semibold text-muted capitalize">{fmtDate(d.date, { weekday: "long", day: "numeric", month: "long" })}</p>
        <p className="mt-1 text-lg font-extrabold tabular-nums">{fmt(d.revenue)}</p>
        <p className="text-xs text-muted">{d.orders} paid orders</p>
      </div>
    );
  };

  return (
    <section className="card p-6 xl:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-bold">Revenue analytics</h2>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <p className="text-3xl leading-none font-extrabold tracking-tight tabular-nums">{fmt(s.total)}</p>
            {s.delta != null && (
              <span className={cx("mb-0.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold", s.delta >= 0 ? "bg-emerald-50 text-ok" : "bg-red-50 text-bad")}>
                {s.delta >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{Math.abs(s.delta).toFixed(0)}% vs previous 7 days
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-1 rounded-full bg-stone-100 p-1">
          {([7, 14] as const).map((r) => (
            <button key={r} onClick={() => setRange(r)} className={cx("rounded-full px-4 py-1.5 text-xs font-bold transition-all", range === r ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink")}>{r} days</button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        {[
          ["Average / day", fmt(s.avg)],
          ["Best day", `${fmt(s.best.revenue)}`, fmtDate(s.best.date, { day: "numeric", month: "short" })],
          ["Paid orders", String(s.orders)],
        ].map(([l, v, sub]) => (
          <div key={l} className="rounded-2xl bg-paper px-4 py-3"><p className="text-[11px] font-bold tracking-wide text-muted uppercase">{l}</p><p className="mt-0.5 text-[0.95rem] font-extrabold tabular-nums">{v}</p>{sub && <p className="text-xs text-muted capitalize">{sub}</p>}</div>
        ))}
      </div>

      <div className="mt-4">
        <ResponsiveContainer width="100%" height={250}>
          <AreaChart data={s.cur} margin={{ left: 0, right: 12, top: 18 }}>
            <defs>
              <linearGradient id="rev2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#12a06d" stopOpacity={0.32} /><stop offset="100%" stopColor="#12a06d" stopOpacity={0} /></linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#e8eeea" strokeDasharray="3 5" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} tick={{ fontSize: 11, fill: "#6a7b73" }} />
            <YAxis tickLine={false} axisLine={false} width={44} tick={{ fontSize: 11, fill: "#6a7b73" }} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
            <Tooltip content={<Tip />} cursor={{ stroke: "#12a06d", strokeWidth: 1, strokeDasharray: "4 4" }} />
            <ReferenceLine y={s.avg} stroke="#0b3a2b" strokeOpacity={0.35} strokeDasharray="5 5" label={{ value: "avg", position: "insideTopRight", fontSize: 10, fill: "#0b3a2b", fillOpacity: 0.6 }} />
            <Area type="monotone" dataKey="revenue" stroke="#12a06d" strokeWidth={3} fill="url(#rev2)" activeDot={{ r: 6, stroke: "#fff", strokeWidth: 3, fill: "#12a06d" }} />
            <ReferenceDot x={s.best.label} y={s.best.revenue} r={6} fill="#0b3a2b" stroke="#fff" strokeWidth={3} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

const STATUS_COLOR: Record<string, string> = { COMPLETED: "#12a06d", READY: "#7cc9a6", PREPARING: "#0d9488", PENDING: "#e0a21c", CANCELLED: "#d4524e" };

/** Orders overview: ring with the total in the centre and a legend with share bars. */
export function OrdersOverview({ items }: { items: { status: string; label: string; value: number }[] }) {
  const total = items.reduce((a, i) => a + i.value, 0);
  const R = 62, C = 2 * Math.PI * R;
  let acc = 0;
  const sorted = [...items].filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative h-44 w-44">
        <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
          <circle cx="80" cy="80" r={R} fill="none" stroke="#eef3f0" strokeWidth="16" />
          {sorted.map((i) => {
            const len = (i.value / total) * C, gap = sorted.length > 1 ? 3 : 0;
            const el = <circle key={i.status} cx="80" cy="80" r={R} fill="none" stroke={STATUS_COLOR[i.status] ?? "#a8b8b0"} strokeWidth="16" strokeLinecap="round" strokeDasharray={`${Math.max(len - gap, 0.5)} ${C}`} strokeDashoffset={-acc} />;
            acc += len; return el;
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center"><div><p className="text-3xl leading-none font-extrabold tabular-nums">{total}</p><p className="mt-1 text-[11px] font-bold tracking-wide text-muted uppercase">orders</p></div></div>
      </div>
      <ul className="w-full space-y-3">
        {sorted.map((i) => {
          const pct = (i.value / total) * 100;
          return (
            <li key={i.status}>
              <div className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLOR[i.status] }} />{i.label}</span><span className="tabular-nums"><b>{i.value}</b><span className="ms-1.5 text-xs text-muted">{pct < 1 ? "<1" : Math.round(pct)}%</span></span></div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full" style={{ width: `${Math.max(pct, 2)}%`, background: STATUS_COLOR[i.status] }} /></div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
