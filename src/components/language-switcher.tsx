"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Globe } from "lucide-react";
import { setLocale } from "@/actions/auth";
import { LOCALES, type Locale } from "@/lib/i18n";
import { useT } from "./i18n-client";
import { cx } from "./ui";

const HINT: Record<Locale, string> = { fr: "France · Maroc", en: "English", ar: "العالم العربي" };

/**
 * Language switcher.
 *  mode="menu"       – globe button + dropdown with full language names (login page, public menu)
 *  mode="segmented"  – compact FR / AR / EN control with a sliding highlight (sidebar)
 * tone: "light" for white surfaces, "dark" for the green surfaces.
 */
export function LanguageSwitcher({ mode = "menu", tone = "light", className }: { mode?: "menu" | "segmented"; tone?: "light" | "dark"; className?: string }) {
  const { locale } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ right: 0, top: 0 });
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const dark = tone === "dark";
  const cur = LOCALES.find((l) => l.code === locale) ?? LOCALES[0];

  const change = (code: Locale) => { setOpen(false); if (code === locale) return; start(async () => { await setLocale(code); router.refresh(); }); };

  const place = useCallback(() => { const r = btn.current?.getBoundingClientRect(); if (r) setPos({ right: Math.max(8, window.innerWidth - r.right), top: r.bottom + 8 }); }, []);
  useLayoutEffect(() => { if (open) place(); }, [open, place]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { const n = e.target as Node; if (!pop.current?.contains(n) && !btn.current?.contains(n)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key); window.addEventListener("resize", place); window.addEventListener("scroll", place, true);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, place]);

  if (mode === "segmented") {
    return (
      <div role="radiogroup" aria-label="Language" className={cx("flex gap-1 rounded-xl p-1", dark ? "bg-white/[0.07] ring-1 ring-white/10" : "bg-stone-100", pending && "opacity-70", className)}>
        {LOCALES.map((l) => {
          const on = l.code === locale;
          return (
            <button key={l.code} role="radio" aria-checked={on} title={l.label} onClick={() => change(l.code)}
              className={cx("relative flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors", on ? (dark ? "text-forest" : "text-white") : dark ? "text-emerald-50/70 hover:text-white" : "text-muted hover:text-ink")}>
              {on && <motion.span layoutId={`lang-seg-${tone}`} className={cx("absolute inset-0 rounded-lg shadow", dark ? "bg-white" : "bg-forest")} transition={{ type: "spring", damping: 28, stiffness: 400 }} />}
              <span className="relative">{l.code.toUpperCase()}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <>
      <button ref={btn} type="button" onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open}
        className={cx("inline-flex items-center gap-2 rounded-full py-1.5 ps-1.5 pe-3 text-sm font-bold transition-all", pending && "opacity-70",
          dark ? "bg-white/12 text-white ring-1 ring-white/20 backdrop-blur hover:bg-white/20" : "border bg-white text-ink shadow-sm hover:border-brand", !dark && (open ? "border-brand ring-4 ring-brand/15" : "border-line"), className)}>
        <span className={cx("grid h-8 w-8 place-items-center rounded-full", dark ? "bg-white/15" : "bg-brand-50 text-brand-600")}><Globe size={16} /></span>
        <span>{cur.label}</span>
        <ChevronDown size={14} className={cx("transition-transform duration-200", dark ? "text-white/70" : "text-muted", open && "rotate-180")} />
      </button>

      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {open && (
            <motion.div ref={pop} role="listbox" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} transition={{ duration: 0.15 }}
              style={{ position: "fixed", right: pos.right, top: pos.top }}
              className="z-[80] w-64 overflow-hidden rounded-3xl border border-line bg-white p-2 shadow-[0_28px_60px_-20px_rgba(7,42,32,.5)]">
              {LOCALES.map((l) => {
                const on = l.code === locale;
                return (
                  <button key={l.code} role="option" aria-selected={on} onClick={() => change(l.code)}
                    className={cx("flex w-full items-center gap-3 rounded-2xl p-2.5 text-start transition-colors", on ? "bg-brand-50" : "hover:bg-paper")}>
                    <span className={cx("grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xs font-extrabold tracking-wide", on ? "bg-forest text-white" : "bg-paper text-forest ring-1 ring-line")}>{l.code.toUpperCase()}</span>
                    <span className="min-w-0 flex-1"><span className={cx("block text-sm leading-tight font-bold", on && "text-brand-600")} dir={l.code === "ar" ? "rtl" : "ltr"}>{l.label}</span><span className="block text-xs text-muted">{HINT[l.code]}</span></span>
                    {on && <Check size={17} className="shrink-0 text-brand-600" />}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>, document.body)}
    </>
  );
}
