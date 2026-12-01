"use client";
import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Inbox, TrendingDown, TrendingUp, X } from "lucide-react";
import clsx from "clsx";
import { useT } from "./i18n-client";

export const cx = clsx;

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight md:text-3xl">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

const TONES: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  PREPARING: "bg-sky-50 text-sky-700 ring-sky-200",
  READY: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  COMPLETED: "bg-slate-100 text-slate-600 ring-slate-200",
  CANCELLED: "bg-red-50 text-red-700 ring-red-200",
  PAID: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  PARTIAL: "bg-amber-50 text-amber-700 ring-amber-200",
  UNPAID: "bg-red-50 text-red-700 ring-red-200",
  AVAILABLE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  OCCUPIED: "bg-teal-50 text-teal-700 ring-teal-200",
  RESERVED: "bg-amber-50 text-amber-700 ring-amber-200",
  neutral: "bg-slate-100 text-slate-600 ring-slate-200",
};
export function Badge({ tone = "neutral", children }: { tone?: string; children: React.ReactNode }) {
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset", TONES[tone] ?? TONES.neutral)}>{children}</span>;
}
export function StatusBadge({ status, prefix = "status" }: { status: string; prefix?: string }) {
  const { t } = useT();
  return <Badge tone={status}>{t(`${prefix}.${status}`)}</Badge>;
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={onClose}>
          <motion.div
            onMouseDown={(e) => e.stopPropagation()}
            className={cx("card max-h-[92vh] w-full overflow-y-auto rounded-b-none p-5 sm:rounded-b-[1.1rem]", wide ? "max-w-3xl" : "max-w-lg")}
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: "spring", damping: 26, stiffness: 300 }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">{title}</h2>
              <button className="rounded-lg p-1.5 hover:bg-stone-100" onClick={onClose} aria-label="Close"><X size={18} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Stat({ label, value, hint, icon, tone = "brand", delta, featured }: { label: string; value: string; hint?: string; icon: React.ReactNode; tone?: "brand" | "dark" | "green" | "terra"; delta?: number | null; featured?: boolean }) {
  const bg = { brand: "bg-brand-50 text-brand-600", dark: "bg-stone-100 text-ink", green: "bg-emerald-50 text-ok", terra: "bg-teal-50 text-terra" }[tone];
  return (
    <motion.div className={cx("card relative overflow-hidden p-5 hover:-translate-y-0.5 hover:shadow-lg", featured && "hero border-0")} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      {featured && <div className="pointer-events-none absolute -end-10 -top-10 h-36 w-36 rounded-full bg-white/10 blur-2xl" />}
      <div className="relative flex items-start justify-between">
        <div>
          <p className={cx("text-xs font-semibold uppercase tracking-wide", featured ? "text-emerald-100/80" : "text-muted")}>{label}</p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight">{value}</p>
          <div className="mt-1.5 flex items-center gap-2 text-xs">
            {delta != null && (
              <span className={cx("inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-bold", featured ? "bg-white/15 text-white" : delta >= 0 ? "bg-emerald-50 text-ok" : "bg-red-50 text-bad")}>
                {delta >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}{Math.abs(delta).toFixed(0)}%
              </span>
            )}
            {hint && <span className={featured ? "text-emerald-100/70" : "text-muted"}>{hint}</span>}
          </div>
        </div>
        <div className={cx("grid h-11 w-11 place-items-center rounded-2xl", featured ? "bg-white/15 text-white" : bg)}>{icon}</div>
      </div>
    </motion.div>
  );
}

export function Empty({ text, icon }: { text?: string; icon?: React.ReactNode }) {
  const { t } = useT();
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">{icon ?? <Inbox size={26} />}</div>
      <p className="text-sm font-medium text-muted">{text ?? t("common.none")}</p>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("skeleton", className)} />;
}

const EMOJI: [RegExp, string][] = [
  [/couscous/i, "🍛"], [/tajine|tagine|طاجين/i, "🥘"], [/pastilla|bastilla|بسطيلة/i, "🥧"], [/harira|soupe|soup|شوربة|حريرة/i, "🍲"], [/brochette|kebab|skewer/i, "🍢"],
  [/kefta|kofta/i, "🍖"], [/merguez|saucisse|sausage/i, "🌭"], [/poulet|chicken|دجاج/i, "🍗"], [/agneau|lamb|mouton|steak|bœuf|boeuf|beef/i, "🥩"],
  [/briouate|samoussa|samosa/i, "🥟"], [/zaalouk|aubergine|eggplant/i, "🍆"], [/salade d.orange|orange|jus|juice/i, "🍊"], [/salade|salad|سلطة/i, "🥗"],
  [/th[eé]|tea|أتاي/i, "🍵"], [/caf[eé]|coffee|espresso|cappuccino/i, "☕"], [/eau|water|ماء/i, "💧"], [/limonade|citron|lemon/i, "🍋"],
  [/p[aâ]tisserie|gateau|gâteau|cookie|biscuit|chebakia|ghriba|حلويات/i, "🍪"], [/dessert|glace|ice|flan|crème|creme/i, "🍮"],
  [/pizza/i, "🍕"], [/burger/i, "🍔"], [/frites|fries/i, "🍟"], [/p[aâ]tes|pasta/i, "🍝"], [/poisson|fish|sardine/i, "🐟"], [/crevette|shrimp/i, "🍤"],
];

export function FoodImage({ src, name, className, priority }: { src?: string | null; name: string; className?: string; priority?: boolean }) {
  // Real photo when available. While it loads the box is already sized (no layout shift) and shows a shimmer;
  // if there is no photo or it fails to load, an illustrated tile chosen from the dish name is shown instead.
  const [state, setState] = useState<"loading" | "ok" | "error">(src ? "loading" : "error");
  const [last, setLast] = useState(src);
  if (src !== last) { setLast(src); setState(src ? "loading" : "error"); }
  const ref = useCallback((el: HTMLImageElement | null) => { if (el?.complete) setState(el.naturalWidth > 0 ? "ok" : "error"); }, []);

  if (!src || state === "error") {
    const emoji = EMOJI.find(([r]) => r.test(name))?.[1];
    return (
      <div className={cx("relative grid place-items-center overflow-hidden [container-type:size] bg-linear-to-br from-emerald-100 via-emerald-50 to-teal-100", className)} role="img" aria-label={name}>
        <div className="absolute -end-4 -top-4 h-16 w-16 rounded-full bg-white/50 blur-xl" />
        {emoji ? <span className="relative select-none leading-none drop-shadow-sm" style={{ fontSize: "min(52cqh, 3.2rem)" }}>{emoji}</span> : <span className="relative font-display text-2xl font-bold text-brand-600/70">{name.trim().charAt(0).toUpperCase()}</span>}
      </div>
    );
  }
  return (
    <div className={cx("relative overflow-hidden bg-emerald-50", className)}>
      {state === "loading" && <div className="skeleton absolute inset-0 !rounded-none" />}
      <img
        ref={ref} src={src} alt={name} decoding="async" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"}
        onLoad={() => setState("ok")} onError={() => setState("error")}
        className={cx("absolute inset-0 h-full w-full object-cover transition-opacity duration-500", state === "ok" ? "opacity-100" : "opacity-0")}
      />
    </div>
  );
}
