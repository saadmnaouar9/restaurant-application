"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Search } from "lucide-react";
import { cx } from "./ui";

/** Custom dropdown (replaces the browser-native <select> popup). Keyboard: ↑ ↓ Enter Esc, type to search when `searchable`. */
export type Opt = { value: string; label: string; sub?: string; left?: React.ReactNode; right?: React.ReactNode; disabled?: boolean };

export function Select({ value, onChange, options, placeholder, searchable, searchPlaceholder, className, emptyText = "No result" }: {
  value: string; onChange: (v: string) => void; options: Opt[]; placeholder?: string; searchable?: boolean; searchPlaceholder?: string; className?: string; emptyText?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [box, setBox] = useState({ left: 0, top: 0, width: 0, up: false });
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const sel = options.find((o) => o.value === value);
  const shown = useMemo(() => (q ? options.filter((o) => `${o.label} ${o.sub ?? ""}`.toLowerCase().includes(q.toLowerCase())) : options), [options, q]);
  const MAXH = 320;

  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect(); if (!r) return;
    const width = Math.max(r.width, 260), left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    const up = r.bottom + MAXH + 16 > window.innerHeight && r.top > MAXH / 2;
    setBox({ left, width, up, top: up ? r.top - 8 : r.bottom + 8 });
  }, []);
  useLayoutEffect(() => { if (open) place(); }, [open, place]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { const n = e.target as Node; if (!pop.current?.contains(n) && !btn.current?.contains(n)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", esc, true); window.addEventListener("resize", place); window.addEventListener("scroll", place, true);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", esc, true); window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, place]);
  useEffect(() => { list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [active, open]);

  const openIt = () => { setQ(""); setActive(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true); };
  const choose = (o: Opt) => { if (o.disabled) return; onChange(o.value); setOpen(false); btn.current?.focus(); };
  const key = (e: React.KeyboardEvent) => {
    if (!open) { if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); openIt(); } return; }
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); btn.current?.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(shown.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); const o = shown[active]; if (o) choose(o); }
  };

  return (
    <>
      <button ref={btn} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} onClick={() => (open ? setOpen(false) : openIt())} onKeyDown={key}
        className={cx("input flex items-center gap-2.5 text-start", open && "!border-brand ring-4 ring-brand/15", className)}>
        {sel?.left && <span className="shrink-0">{sel.left}</span>}
        <span className={cx("min-w-0 flex-1 truncate", (!sel || sel.value === "") && "text-stone-400")}>{sel && sel.value !== "" ? sel.label : placeholder ?? sel?.label ?? ""}</span>
        {sel && sel.value !== "" && sel.right && <span className="shrink-0">{sel.right}</span>}
        <ChevronDown size={16} className={cx("shrink-0 text-muted transition-transform duration-200", open && "rotate-180")} />
      </button>

      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {open && (
            <motion.div ref={pop} initial={{ opacity: 0, y: box.up ? 6 : -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: box.up ? 6 : -6, scale: 0.98 }} transition={{ duration: 0.14 }}
              style={{ position: "fixed", left: box.left, width: box.width, top: box.top, transform: box.up ? "translateY(-100%)" : undefined }}
              className="z-[70] overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-[0_24px_60px_-18px_rgba(7,42,32,.45),0_2px_8px_rgba(7,42,32,.08)]">
              {searchable && (
                <div className="relative mb-1.5">
                  <Search size={15} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
                  <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} onKeyDown={key} placeholder={searchPlaceholder ?? "Search…"}
                    className="h-10 w-full rounded-xl bg-paper ps-9 pe-3 text-sm outline-none placeholder:text-stone-400 focus:ring-2 focus:ring-brand/30" />
                </div>
              )}
              <ul ref={list} role="listbox" className="scroll-thin overflow-y-auto" style={{ maxHeight: MAXH - (searchable ? 56 : 0) }}>
                {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">{emptyText}</li>}
                {shown.map((o, i) => {
                  const on = o.value === value;
                  return (
                    <li key={o.value || "__empty"} role="option" aria-selected={on} aria-disabled={o.disabled} data-i={i} onMouseEnter={() => setActive(i)} onClick={() => choose(o)}
                      className={cx("flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors", o.disabled && "cursor-not-allowed opacity-40", i === active ? "bg-brand-50" : "", on && "font-bold")}>
                      {o.left && <span className="shrink-0">{o.left}</span>}
                      <span className="min-w-0 flex-1"><span className={cx("block truncate text-sm leading-tight", on ? "text-brand-600" : "text-ink")}>{o.label}</span>{o.sub && <span className="block truncate text-xs font-normal text-muted">{o.sub}</span>}</span>
                      {o.right && <span className="shrink-0">{o.right}</span>}
                      {on && <Check size={16} className="shrink-0 text-brand-600" />}
                    </li>
                  );
                })}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>, document.body)}
    </>
  );
}
