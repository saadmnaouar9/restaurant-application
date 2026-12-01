"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Bike, BellRing, CheckCheck, Clock, Flame, GripVertical, ShoppingBag, Timer as TimerIcon, UtensilsCrossed, Volume2, VolumeX } from "lucide-react";
import { kitchenStatus } from "@/actions/orders";
import { useT } from "@/components/i18n-client";
import { FoodImage, PageHeader, cx } from "@/components/ui";

type Item = { id: string; name: string; qty: number; station: string; detail: string; imageUrl: string | null };
type O = { id: string; code: string; type: string; status: string; table: number | null; notes: string | null; createdAt: string; items: Item[] };

const STATIONS = ["KITCHEN", "GRILL", "BAR", "DESSERT"];
const DOT: Record<string, string> = { KITCHEN: "bg-emerald-500", GRILL: "bg-amber-500", BAR: "bg-cyan-600", DESSERT: "bg-rose-400" };
const TYPE_ICON: Record<string, React.ComponentType<{ size?: number }>> = { DINE_IN: UtensilsCrossed, TAKEAWAY: ShoppingBag, DELIVERY: Bike };

const COLS = [
  { s: "PENDING", icon: Clock, tint: "bg-amber-100 text-amber-700", bar: "bg-amber-500", next: "PREPARING", btn: "kds.start", btnIcon: Flame },
  { s: "PREPARING", icon: Flame, tint: "bg-teal-100 text-teal-700", bar: "bg-teal-500", next: "READY", btn: "kds.ready", btnIcon: BellRing },
  { s: "READY", icon: BellRing, tint: "bg-emerald-100 text-emerald-700", bar: "bg-brand", next: "COMPLETED", btn: "kds.complete", btnIcon: CheckCheck },
  { s: "COMPLETED", icon: CheckCheck, tint: "bg-slate-200 text-slate-600", bar: "bg-slate-400", next: null, btn: "", btnIcon: CheckCheck },
] as const;

// Same transitions the server enforces (see setOrderStatus); the server remains the source of truth.
const ALLOWED: Record<string, string[]> = { PENDING: ["PREPARING", "READY"], PREPARING: ["READY"], READY: ["PREPARING", "COMPLETED"], COMPLETED: [] };

function beep() {
  try {
    const ctx = new AudioContext();
    [880, 1175].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.2, ctx.currentTime + i * 0.18); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.18 + 0.16);
      o.start(ctx.currentTime + i * 0.18); o.stop(ctx.currentTime + i * 0.18 + 0.17);
    });
  } catch {}
}

const minutes = (since: string, now: number) => Math.max(0, Math.floor((now - new Date(since).getTime()) / 60000));
const urgency = (status: string, m: number) => (status === "READY" || status === "COMPLETED" ? "done" : m >= 15 ? "late" : m >= 8 ? "warn" : "ok");
const URG = {
  ok: { stripe: "bg-emerald-400", pill: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  warn: { stripe: "bg-amber-400", pill: "bg-amber-50 text-amber-700 ring-amber-200" },
  late: { stripe: "bg-red-500", pill: "bg-red-50 text-red-600 ring-red-200 animate-pulse" },
  done: { stripe: "bg-slate-300", pill: "bg-slate-100 text-slate-500 ring-slate-200" },
};

function Timer({ since, stop, cls }: { since: string; stop?: boolean; cls: string }) {
  const [, tick] = useState(0);
  useEffect(() => { if (stop) return; const i = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(i); }, [stop]);
  const sec = Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 1000));
  const m = Math.floor(sec / 60);
  return (
    <span suppressHydrationWarning className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-xs font-bold tabular-nums ring-1 ring-inset", cls)}>
      <TimerIcon size={12} />{String(m).padStart(2, "0")}:{String(sec % 60).padStart(2, "0")}
    </span>
  );
}

export function KitchenClient({ orders }: { orders: O[] }) {
  const { t } = useT();
  const [station, setStation] = useState("ALL");
  const [sound, setSound] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const [drag, setDrag] = useState<{ id: string; from: string } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [opt, setOpt] = useState<Record<string, string>>({}); // optimistic status while the server confirms
  const [now, setNow] = useState(() => Date.now());
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(i); }, []);
  useEffect(() => {
    const ids = new Set(orders.filter((o) => o.status === "PENDING").map((o) => o.id));
    if (seen.current && sound) { for (const id of ids) if (!seen.current.has(id)) { beep(); break; } }
    seen.current = ids;
  }, [orders, sound]);
  useEffect(() => setOpt({}), [orders]); // fresh server data replaces optimistic state

  const statusOf = (o: O) => opt[o.id] ?? o.status;
  const visible = orders.map((o) => ({ ...o, items: station === "ALL" ? o.items : o.items.filter((i) => i.station === station) })).filter((o) => o.items.length);
  const move = (id: string, s: string) => {
    setOpt((p) => ({ ...p, [id]: s }));
    start(async () => {
      const r = await kitchenStatus(id, s);
      setErr(r.ok ? "" : r.error);
      if (!r.ok) setOpt((p) => { const n = { ...p }; delete n[id]; return n; });
    });
  };
  const canDrop = (col: string) => !!drag && drag.from !== col && ALLOWED[drag.from]?.includes(col);

  const active = visible.filter((o) => ["PENDING", "PREPARING"].includes(statusOf(o)));
  const oldest = active.length ? Math.max(...active.map((o) => minutes(o.createdAt, now))) : 0;
  const stationCount = (s: string) => orders.filter((o) => ["PENDING", "PREPARING"].includes(statusOf(o)) && (s === "ALL" || o.items.some((i) => i.station === s))).length;

  return (
    <>
      <PageHeader title={t("kds.title")} sub="Drag an order card into the next column — or use the buttons">
        <div className={cx("flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-inset", oldest >= 15 ? "bg-red-50 text-red-600 ring-red-200" : oldest >= 8 ? "bg-amber-50 text-amber-700 ring-amber-200" : "bg-emerald-50 text-emerald-700 ring-emerald-200")}>
          <TimerIcon size={15} />{active.length ? `Longest wait ${oldest} min` : "All caught up"}
        </div>
        <button className={cx("btn", sound ? "btn-primary" : "btn-ghost")} onClick={() => { setSound(!sound); if (!sound) beep(); }}>{sound ? <Volume2 size={16} /> : <VolumeX size={16} />}{t("kds.sound")}</button>
      </PageHeader>

      <div className="mb-5 inline-flex max-w-full flex-wrap gap-1 rounded-2xl border border-line bg-white p-1 shadow-sm">
        {["ALL", ...STATIONS].map((s) => (
          <button key={s} onClick={() => setStation(s)} className={cx("flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors", station === s ? "bg-forest text-white shadow" : "text-muted hover:bg-paper")}>
            {s !== "ALL" && <span className={cx("h-2 w-2 rounded-full", DOT[s])} />}
            {s === "ALL" ? t("kds.all") : s}
            <span className={cx("rounded-full px-1.5 text-[11px] font-bold", station === s ? "bg-white/20" : "bg-stone-100")}>{stationCount(s)}</span>
          </button>
        ))}
      </div>

      {err && <p className="mb-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-bad">{err}</p>}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {COLS.map((c) => {
          const list = visible.filter((o) => statusOf(o) === c.s);
          const ok = canDrop(c.s), hot = ok && over === c.s;
          return (
            <section key={c.s}
              onDragOver={(e) => { if (ok) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; } }}
              onDragEnter={() => ok && setOver(c.s)}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver((v) => (v === c.s ? null : v)); }}
              onDrop={(e) => { e.preventDefault(); const id = drag?.id; setDrag(null); setOver(null); if (id && ok) move(id, c.s); }}
              className={cx("relative flex flex-col overflow-hidden rounded-3xl border p-3 pt-4 transition-all duration-150",
                hot ? "border-brand bg-brand-50 ring-4 ring-brand/25" : ok ? "border-dashed border-brand/50 bg-brand-50/50 ring-brand/10" : "border-line bg-white/70",
                drag && !ok && drag.from !== c.s && "opacity-50")}>
              <span className={cx("absolute inset-x-0 top-0 h-1", c.bar)} />
              <header className="mb-3 flex items-center gap-2.5 px-1">
                <span className={cx("grid h-9 w-9 place-items-center rounded-xl", c.tint)}><c.icon size={18} /></span>
                <h2 className="flex-1 font-bold">{t(`status.${c.s}`)}</h2>
                <span className="grid h-7 min-w-7 place-items-center rounded-full bg-white px-2 text-sm font-bold shadow-sm ring-1 ring-line">{list.length}</span>
              </header>

              <div className="scroll-thin min-h-40 flex-1 space-y-2.5 overflow-y-auto pe-0.5 xl:max-h-[calc(100vh-21rem)]">
                {ok && list.length === 0 && <div className="grid h-32 place-items-center rounded-2xl border-2 border-dashed border-brand/40 text-sm font-semibold text-brand-600">↓ {t(`status.${c.s}`)}</div>}
                {!ok && list.length === 0 && <div className="grid h-32 place-items-center text-center text-sm text-muted"><span><c.icon size={22} className="mx-auto mb-2 opacity-40" />{t("common.none")}</span></div>}
                <AnimatePresence initial={false}>
                  {list.map((o) => {
                    const st = statusOf(o), m = minutes(o.createdAt, now), u = URG[urgency(st, m)];
                    const draggable = ALLOWED[st]?.length > 0;
                    const TypeIcon = TYPE_ICON[o.type] ?? UtensilsCrossed;
                    return (
                      <motion.article key={o.id} layout initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: drag?.id === o.id ? 0.4 : 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                        className={cx("relative overflow-hidden rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(7,42,32,.05),0_10px_24px_-16px_rgba(7,42,32,.3)] transition-shadow hover:shadow-[0_14px_30px_-14px_rgba(7,42,32,.35)]", st === "COMPLETED" && "opacity-80")}>
                        <span className={cx("absolute inset-y-0 start-0 w-1.5", u.stripe)} />
                        <div
                          draggable={draggable}
                          onDragStart={(e) => {
                            const card = e.currentTarget.parentElement as HTMLElement;
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setData("text/plain", o.id);
                            e.dataTransfer.setDragImage(card, 24, 24);
                            setDrag({ id: o.id, from: st });
                          }}
                          onDragEnd={() => { setDrag(null); setOver(null); }}
                          className={cx("p-3.5 ps-5", draggable && "cursor-grab active:cursor-grabbing")}>
                          <div className="mb-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper text-forest ring-1 ring-line"><TypeIcon size={18} /></span>
                                <div className="min-w-0">
                                  <p className="text-base leading-tight font-extrabold whitespace-nowrap">{o.code}</p>
                                  <p className="truncate text-xs text-muted">{t(`type.${o.type}`)}{o.table ? <> · <b className="text-forest">T{o.table}</b></> : null}</p>
                                </div>
                              </div>
                              {draggable && <GripVertical size={16} className="shrink-0 text-stone-300" />}
                            </div>
                            <div className="mt-2.5 flex items-center justify-between">
                              <span className="text-xs text-muted" suppressHydrationWarning>{new Date(o.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                              <Timer since={o.createdAt} stop={st === "COMPLETED" || st === "READY"} cls={u.pill} />
                            </div>
                          </div>
                          <ul className="space-y-2">
                            {o.items.map((i) => (
                              <li key={i.id} className="flex items-center gap-2.5">
                                <div className="relative shrink-0">
                                  <FoodImage src={i.imageUrl} name={i.name} className="h-10 w-10 rounded-xl" />
                                  <span className="absolute -end-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-forest px-1 text-[11px] font-bold text-white ring-2 ring-white">{i.qty}</span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm leading-tight font-semibold">{i.name}</p>
                                  {i.detail && <p className="truncate text-xs italic text-terra">{i.detail}</p>}
                                </div>
                                <span title={i.station} className={cx("h-2 w-2 shrink-0 rounded-full", DOT[i.station] ?? "bg-stone-300")} />
                              </li>
                            ))}
                          </ul>
                          {o.notes && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 ring-1 ring-amber-200">⚠ {o.notes}</p>}
                        </div>
                        {c.next && (
                          <div className="px-3.5 pb-3.5 ps-5">
                            <button disabled={pending} onClick={() => move(o.id, c.next!)} className={cx("btn w-full py-2.5", c.s === "READY" ? "btn-dark" : "btn-primary")}>
                              <c.btnIcon size={16} />{t(c.btn)}<ArrowRight size={15} className="ms-auto opacity-70" />
                            </button>
                          </div>
                        )}
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
