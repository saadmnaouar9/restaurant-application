"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import { useT } from "./i18n-client";
import { cx } from "./ui";

/**
 * Custom date / date-time picker (replaces the browser-native one).
 * value format is identical to the native inputs: "YYYY-MM-DD" (date) or "YYYY-MM-DDTHH:mm" (datetime, local time).
 */
type Mode = "date" | "datetime";
const L = {
  fr: { clear: "Effacer", today: "Aujourd'hui", done: "Valider", pick: "Choisir une date", time: "Heure", now: "Maintenant" },
  en: { clear: "Clear", today: "Today", done: "Done", pick: "Pick a date", time: "Time", now: "Now" },
  ar: { clear: "مسح", today: "اليوم", done: "تأكيد", pick: "اختر تاريخاً", time: "الوقت", now: "الآن" },
} as const;
const INTL = { fr: "fr-FR", en: "en-GB", ar: "ar-MA" } as const;

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (v: string): { d: Date; h: number; m: number } | null => {
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  return m ? { d: new Date(+m[1], +m[2] - 1, +m[3]), h: m[4] ? +m[4] : 0, m: m[5] ? +m[5] : 0 } : null;
};
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

export function DateTimePicker({ value, onChange, mode = "date", min, className, placeholder }: {
  value: string; onChange: (v: string) => void; mode?: Mode; min?: string; className?: string; placeholder?: string;
}) {
  const { locale } = useT();
  const tx = L[locale], intl = INTL[locale];
  const cur = parse(value);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => { const b = cur?.d ?? new Date(); return new Date(b.getFullYear(), b.getMonth(), 1); });
  const [pos, setPos] = useState({ left: 0, top: 0 });
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const W = mode === "datetime" ? 456 : 320, H = mode === "datetime" ? 440 : 392;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const minD = min === "today" ? today : min ? parse(min)?.d : null;

  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect(); if (!r) return;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - W - 8));
    const below = r.bottom + 8, top = below + H > window.innerHeight - 8 && r.top - H - 8 > 8 ? r.top - H - 8 : below;
    setPos({ left, top });
  }, [W, H]);
  useLayoutEffect(() => { if (open) place(); }, [open, place]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { const n = e.target as Node; if (!pop.current?.contains(n) && !btn.current?.contains(n)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key, true);
    window.addEventListener("resize", place); window.addEventListener("scroll", place, true);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key, true); window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, place]);
  // bring the selected hour / minute into view when opening
  const hasValue = !!cur;
  useEffect(() => { if (open) pop.current?.querySelectorAll("[data-sel=true]").forEach((el) => (el as HTMLElement).scrollIntoView({ block: "nearest" })); }, [open, hasValue]);

  const emit = (d: Date, h: number, m: number) => onChange(mode === "date" ? ymd(d) : `${ymd(d)}T${pad(h)}:${pad(m)}`);
  const pickDay = (d: Date) => emit(d, cur?.h ?? 19, cur?.m ?? 0);
  const setTime = (h: number, m: number) => emit(cur?.d ?? (minD && minD > today ? minD : today), h, m);

  // month grid, Monday first
  const first = new Date(view.getFullYear(), view.getMonth(), 1);
  const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  const monthLabel = new Intl.DateTimeFormat(intl, { month: "long", year: "numeric" }).format(view);
  const weekdays = days.slice(0, 7).map((d) => new Intl.DateTimeFormat(intl, { weekday: "short" }).format(d).replace(".", "").slice(0, 2));
  const display = cur ? (mode === "date" ? new Intl.DateTimeFormat(intl, { day: "2-digit", month: "short", year: "numeric" }).format(cur.d) : `${new Intl.DateTimeFormat(intl, { day: "2-digit", month: "short", year: "numeric" }).format(cur.d)} · ${pad(cur.h)}:${pad(cur.m)}`) : "";
  const shift = (n: number) => setView(new Date(view.getFullYear(), view.getMonth() + n, 1));

  return (
    <>
      <button ref={btn} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => { if (!open && cur) setView(new Date(cur.d.getFullYear(), cur.d.getMonth(), 1)); setOpen(!open); }}
        className={cx("input flex items-center gap-2.5 text-start", open && "!border-brand ring-4 ring-brand/15", className)}>
        <CalendarDays size={17} className="shrink-0 text-brand-600" />
        <span className={cx("flex-1 truncate", !display && "text-stone-400")}>{display || placeholder || tx.pick}</span>
        {mode === "datetime" && <Clock size={15} className="shrink-0 text-stone-300" />}
      </button>

      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {open && (
            <motion.div ref={pop} role="dialog" aria-label={tx.pick} initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} transition={{ duration: 0.16 }}
              style={{ position: "fixed", left: pos.left, top: pos.top, width: W }}
              className="z-[70] overflow-hidden rounded-3xl border border-line bg-white shadow-[0_30px_70px_-20px_rgba(7,42,32,.45),0_2px_8px_rgba(7,42,32,.08)]">
              <div className="flex">
                {/* calendar */}
                <div className="min-w-0 flex-1 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-[0.95rem] font-extrabold tracking-tight capitalize">{monthLabel}</p>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => shift(-1)} className="grid h-8 w-8 place-items-center rounded-xl text-muted transition-colors hover:bg-brand-50 hover:text-brand-600 rtl:rotate-180" aria-label="Previous month"><ChevronLeft size={17} /></button>
                      <button type="button" onClick={() => shift(1)} className="grid h-8 w-8 place-items-center rounded-xl text-muted transition-colors hover:bg-brand-50 hover:text-brand-600 rtl:rotate-180" aria-label="Next month"><ChevronRight size={17} /></button>
                    </div>
                  </div>
                  <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-bold tracking-wide text-stone-400 uppercase">{weekdays.map((w, i) => <span key={i} className="py-1">{w}</span>)}</div>
                  <div className="grid grid-cols-7 gap-y-0.5">
                    {days.map((d) => {
                      const inMonth = d.getMonth() === view.getMonth(), sel = !!cur && ymd(d) === ymd(cur.d), isToday = ymd(d) === ymd(today), off = !!minD && d < minD;
                      return (
                        <button key={d.toISOString()} type="button" disabled={off} onClick={() => pickDay(d)} aria-pressed={sel}
                          className={cx("relative mx-auto grid h-9 w-9 place-items-center rounded-full text-sm font-semibold transition-all",
                            sel ? "bg-linear-to-br from-brand to-brand-600 text-white shadow-[0_6px_14px_-6px_rgba(18,160,109,.9)]" : off ? "cursor-not-allowed text-stone-300 line-through decoration-stone-200" : inMonth ? "text-ink hover:bg-brand-50 hover:text-brand-600" : "text-stone-300 hover:bg-paper",
                            isToday && !sel && "ring-1 ring-brand/50 text-brand-600")}>
                          {d.getDate()}
                          {isToday && !sel && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-brand" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* time */}
                {mode === "datetime" && (
                  <div className="flex w-[8.6rem] shrink-0 flex-col border-s border-line bg-paper/60 p-3">
                    <p className="mb-2 flex items-center justify-center gap-1.5 text-[11px] font-bold tracking-wide text-stone-400 uppercase"><Clock size={12} />{tx.time}</p>
                    <div className="grid min-h-0 flex-1 grid-cols-2 gap-1.5">
                      {[Array.from({ length: 24 }, (_, i) => i), MINUTES].map((col, ci) => (
                        <div key={ci} className="scroll-thin h-[15.5rem] space-y-1 overflow-y-auto pe-0.5">
                          {col.map((n) => {
                            const sel = !!cur && (ci === 0 ? cur.h === n : cur.m === n);
                            return <button key={n} type="button" data-sel={sel} onClick={() => setTime(ci === 0 ? n : cur?.h ?? 19, ci === 0 ? cur?.m ?? 0 : n)}
                              className={cx("block w-full rounded-xl py-1.5 text-sm font-bold tabular-nums transition-colors", sel ? "bg-forest text-white shadow" : "text-stone-600 hover:bg-white hover:text-brand-600")}>{pad(n)}</button>;
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-line bg-white px-4 py-3">
                <button type="button" onClick={() => { onChange(""); setOpen(false); }} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-muted hover:text-bad"><X size={14} />{tx.clear}</button>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => { const n = new Date(); setView(new Date(n.getFullYear(), n.getMonth(), 1)); emit(today, mode === "datetime" ? n.getHours() : 0, mode === "datetime" ? Math.round(n.getMinutes() / 5) * 5 % 60 : 0); }}
                    className="rounded-lg px-2 py-1 text-sm font-semibold text-brand-600 hover:bg-brand-50">{mode === "datetime" ? tx.now : tx.today}</button>
                  <button type="button" onClick={() => setOpen(false)} className="btn btn-primary !rounded-xl !px-4 !py-2">{tx.done}</button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>, document.body)}
    </>
  );
}
