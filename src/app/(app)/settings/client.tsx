"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Banknote, Building2, Check, Clock, Copy, Home, Loader2, Mail, MapPin, Palette, Phone, ReceiptText, Save, Store, Trash2, Undo2, Upload } from "lucide-react";
import { saveSettings } from "@/actions/admin";
import { setLocale } from "@/actions/auth";
import { useT } from "@/components/i18n-client";
import { ColorPicker } from "@/components/color-picker";
import { Select } from "@/components/select";
import { PageHeader, cx } from "@/components/ui";
import { CURRENCIES } from "@/lib/format";
import { LOCALES } from "@/lib/i18n";

type Hours = Record<string, { open: string; close: string; closed: boolean }>;
type S = { name: string; phone: string; email: string; address: string; city: string; logoUrl: string; primaryColor: string; currency: string; taxRate: number; taxInclusive: boolean; defaultLocale: "fr" | "ar" | "en"; receiptHeader: string; receiptFooter: string; loyaltyRate: number; openingHours: Hours };
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const CUR_NAME: Record<string, string> = { MAD: "Moroccan dirham", EUR: "Euro", USD: "US dollar", GBP: "British pound", AED: "UAE dirham", SAR: "Saudi riyal", CAD: "Canadian dollar" };
const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

function SectionTitle({ icon: Icon, title, sub }: { icon: React.ComponentType<{ size?: number }>; title: string; sub: string }) {
  return (
    <div className="mb-5 flex items-start gap-3.5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Icon size={20} /></span>
      <div><h2 className="font-extrabold leading-tight">{title}</h2><p className="mt-0.5 text-sm text-muted">{sub}</p></div>
    </div>
  );
}
function Field({ label, icon: Icon, children, hint }: { label: string; icon?: React.ComponentType<{ size?: number }>; children?: React.ReactNode; hint?: string }) {
  return (
    <div>
      <label className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-ink/70 uppercase">{Icon && <Icon size={13} />}{label}</label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}
function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cx("relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 focus-visible:ring-4 focus-visible:ring-brand/25 focus-visible:outline-none", on ? "bg-brand" : "bg-stone-300")}>
      <motion.span layout transition={{ type: "spring", damping: 24, stiffness: 420 }} className={cx("absolute top-1 h-5 w-5 rounded-full bg-white shadow", on ? "end-1" : "start-1")} />
    </button>
  );
}

export function SettingsClient({ init }: { init: S }) {
  const { t, locale } = useT();
  const router = useRouter();
  const [base, setBase] = useState(init);
  const [s, setS] = useState(init);
  const [msg, setMsg] = useState(""); const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const set = (p: Partial<S>) => { setMsg(""); setS((cur) => ({ ...cur, ...p })); };
  const dirty = useMemo(() => JSON.stringify(s) !== JSON.stringify(base), [s, base]);
  const intl = locale === "ar" ? "ar-MA" : locale === "en" ? "en-GB" : "fr-FR";
  const dayName = (i: number) => new Intl.DateTimeFormat(intl, { weekday: "long" }).format(new Date(2024, 0, 1 + i));

  const upload = async (file: File) => {
    setErr("");
    const fd = new FormData(); fd.append("file", file);
    const r = await fetch("/api/upload", { method: "POST", body: fd }); const j = await r.json();
    if (!r.ok) setErr(j.error); else set({ logoUrl: j.url });
  };
  const save = () => start(async () => {
    setMsg(""); setErr("");
    const r = await saveSettings(s);
    if (!r.ok) return setErr(r.error);
    await setLocale(s.defaultLocale);
    setBase(s); setMsg("Settings saved"); router.refresh();
  });
  const timeOpts = (v: string) => (TIMES.includes(v) ? TIMES : [...TIMES, v].sort()).map((x) => ({ value: x, label: x }));
  const hoursOf = (d: string) => s.openingHours[d] ?? { open: "09:00", close: "22:00", closed: false };
  const setDay = (d: string, p: Partial<Hours[string]>) => set({ openingHours: { ...s.openingHours, [d]: { ...hoursOf(d), ...p } } });
  const input = "h-12 w-full rounded-2xl border border-line bg-white px-4 text-[0.92rem] font-medium shadow-sm outline-none transition placeholder:font-normal placeholder:text-stone-400 focus:border-brand focus:ring-4 focus:ring-brand/15";

  return (
    <>
      <PageHeader title={t("settings.title")} sub="Your restaurant profile, branding, taxes, receipts and opening hours">
        <button className="btn btn-primary" disabled={pending || !dirty} onClick={save}>{pending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}{t("common.save")}</button>
      </PageHeader>
      {msg && <p className="mb-4 flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-ok ring-1 ring-emerald-100"><Check size={16} />{msg}</p>}
      {err && <p role="alert" className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-bad ring-1 ring-red-100">{err}</p>}

      <div className="grid gap-4 pb-24 xl:grid-cols-3">
        {/* restaurant profile */}
        <section className="card p-6 xl:col-span-2">
          <SectionTitle icon={Store} title="Restaurant profile" sub="Shown on receipts and on your public menu" />
          <div className="flex flex-wrap items-center gap-5 rounded-3xl bg-paper p-4">
            <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-3xl bg-white text-4xl font-extrabold text-brand-600 shadow-sm ring-1 ring-line">
              {s.logoUrl ? <img src={s.logoUrl} alt="" className="h-full w-full object-cover" /> : s.name.charAt(0)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-bold">Logo</p><p className="text-sm text-muted">JPG, PNG or WebP · up to 4 MB</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <label className="btn btn-ghost cursor-pointer !py-2"><Upload size={15} />{s.logoUrl ? "Replace" : "Upload"}<input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>
                {s.logoUrl && <button type="button" className="btn btn-danger !py-2" onClick={() => set({ logoUrl: "" })}><Trash2 size={15} />Remove</button>}
              </div>
            </div>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label={t("common.name")} icon={Building2}><input className={input} value={s.name} onChange={(e) => set({ name: e.target.value })} /></Field></div>
            <Field label={t("common.phone")} icon={Phone}><input className={input} value={s.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+212 …" /></Field>
            <Field label={t("common.email")} icon={Mail}><input className={input} type="email" value={s.email} onChange={(e) => set({ email: e.target.value })} placeholder="contact@…" /></Field>
            <Field label="Address" icon={Home}><input className={input} value={s.address} onChange={(e) => set({ address: e.target.value })} /></Field>
            <Field label="City" icon={MapPin}><input className={input} value={s.city} onChange={(e) => set({ city: e.target.value })} /></Field>
          </div>
        </section>

        {/* branding */}
        <section className="card p-6">
          <SectionTitle icon={Palette} title="Branding" sub="Your accent colour" />
          <Field label="Brand color"><ColorPicker value={s.primaryColor} onChange={(c) => set({ primaryColor: c })} className="!w-full" /></Field>
          <div className="mt-5 rounded-3xl bg-paper p-4">
            <p className="mb-3 text-[11px] font-bold tracking-wide text-muted uppercase">Preview</p>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white shadow-md" style={{ background: s.primaryColor, boxShadow: `0 10px 20px -10px ${s.primaryColor}` }}><Check size={15} />Button</span>
              <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: `${s.primaryColor}1f`, color: s.primaryColor }}>Badge</span>
              <span className="grid h-10 w-10 place-items-center rounded-2xl text-lg font-extrabold text-white" style={{ background: s.primaryColor }}>{s.name.charAt(0)}</span>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white"><div className="h-full w-2/3 rounded-full" style={{ background: s.primaryColor }} /></div>
          </div>
        </section>

        {/* regional & tax */}
        <section className="card p-6">
          <SectionTitle icon={Banknote} title="Currency, tax & language" sub="How prices and totals are shown" />
          <div className="space-y-4">
            <Field label="Currency"><Select value={s.currency} onChange={(v) => set({ currency: v })} className="!h-12 !rounded-2xl" options={CURRENCIES.map((c) => ({ value: c, label: c, sub: CUR_NAME[c], left: <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-[11px] font-extrabold text-brand-600">{c}</span> }))} /></Field>
            <Field label="Default language"><Select value={s.defaultLocale} onChange={(v) => set({ defaultLocale: v as S["defaultLocale"] })} className="!h-12 !rounded-2xl" options={LOCALES.map((l) => ({ value: l.code, label: l.label, left: <span className="grid h-9 w-9 place-items-center rounded-xl bg-paper text-[11px] font-extrabold text-forest ring-1 ring-line">{l.code.toUpperCase()}</span> }))} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tax rate"><div className="relative"><input className={cx(input, "pe-10")} type="number" min="0" max="100" step="0.5" value={s.taxRate} onChange={(e) => set({ taxRate: Number(e.target.value) })} /><span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 font-bold text-muted">%</span></div></Field>
              <Field label="Loyalty"><div className="relative"><input className={cx(input, "pe-14")} type="number" min="1" value={s.loyaltyRate} onChange={(e) => set({ loyaltyRate: Number(e.target.value) })} /><span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-xs font-bold text-muted">{s.currency}</span></div></Field>
            </div>
            <p className="-mt-2 text-xs text-muted">Customers earn 1 point for every {s.loyaltyRate || 0} {s.currency} spent.</p>
            <div className="flex items-center justify-between gap-4 rounded-2xl bg-paper p-4">
              <div><p className="text-sm font-bold">Prices include tax</p><p className="text-xs text-muted">{s.taxInclusive ? "Tax is already inside menu prices" : "Tax is added at checkout"}</p></div>
              <Switch on={s.taxInclusive} onChange={(v) => set({ taxInclusive: v })} label="Prices include tax" />
            </div>
          </div>
        </section>

        {/* receipt */}
        <section className="card p-6 xl:col-span-2">
          <SectionTitle icon={ReceiptText} title="Receipt" sub="Text printed at the top and bottom of every receipt" />
          <div className="grid gap-5 lg:grid-cols-[1fr_16rem]">
            <div className="space-y-4">
              <Field label="Header message"><input className={input} value={s.receiptHeader} onChange={(e) => set({ receiptHeader: e.target.value })} placeholder="Cuisine marocaine…" /></Field>
              <Field label="Footer message"><input className={input} value={s.receiptFooter} onChange={(e) => set({ receiptFooter: e.target.value })} placeholder="Merci de votre visite" /></Field>
            </div>
            <div className="mx-auto w-full max-w-64 rounded-2xl bg-white p-4 text-center text-[11px] leading-relaxed shadow-[0_18px_40px_-20px_rgba(7,42,32,.4)] ring-1 ring-line">
              <span className="mx-auto mb-1.5 grid h-8 w-8 place-items-center rounded-full text-sm font-extrabold text-white" style={{ background: s.primaryColor }}>{s.name.charAt(0)}</span>
              <p className="text-sm font-extrabold">{s.name || "Restaurant"}</p>
              {s.address && <p className="text-stone-400">{s.address}</p>}
              {s.receiptHeader && <p className="mt-1 italic text-stone-500">{s.receiptHeader}</p>}
              <div className="my-2.5 space-y-1 border-y border-dashed border-stone-300 py-2 text-start"><p className="flex justify-between"><span>2× Tajine</span><span>170,00</span></p><p className="flex justify-between"><span>1× Thé</span><span>15,00</span></p></div>
              <p className="flex justify-between text-xs font-extrabold"><span>TOTAL</span><span>{(185 * (s.taxInclusive ? 1 : 1 + (s.taxRate || 0) / 100)).toFixed(2)} {s.currency}</span></p>
              {s.receiptFooter && <p className="mt-2 font-semibold text-stone-500">{s.receiptFooter}</p>}
            </div>
          </div>
        </section>

        {/* opening hours */}
        <section className="card p-6 xl:col-span-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <SectionTitle icon={Clock} title="Opening hours" sub="Shown on your public menu" />
            <button type="button" className="btn btn-ghost !py-2" onClick={() => { const h = hoursOf("mon"); set({ openingHours: Object.fromEntries(DAYS.map((d) => [d, { ...h }])) }); }}><Copy size={15} />Copy Monday to all days</button>
          </div>
          <ul className="grid gap-3 lg:grid-cols-2">
            {DAYS.map((d, i) => {
              const h = hoursOf(d);
              return (
                <li key={d} className={cx("flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border p-4 transition-colors", h.closed ? "border-line bg-paper/70" : "border-line bg-white")}>
                  <Switch on={!h.closed} onChange={(v) => setDay(d, { closed: !v })} label={`${dayName(i)} open`} />
                  <div className="min-w-24 flex-1"><p className={cx("font-bold capitalize", h.closed && "text-stone-400")}>{dayName(i)}</p><p className="text-xs text-muted">{h.closed ? "Closed" : "Open"}</p></div>
                  {!h.closed && (
                    <div className="flex items-center gap-2">
                      <Select value={h.open} onChange={(v) => setDay(d, { open: v })} options={timeOpts(h.open)} className="!w-28 !rounded-xl !py-2.5" />
                      <span className="text-muted">→</span>
                      <Select value={h.close} onChange={(v) => setDay(d, { close: v })} options={timeOpts(h.close)} className="!w-28 !rounded-xl !py-2.5" />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* unsaved changes bar */}
      <AnimatePresence>
        {dirty && (
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }} transition={{ type: "spring", damping: 26, stiffness: 300 }}
            className="no-print fixed inset-x-4 bottom-5 z-40 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-full border border-white/10 bg-forest py-2.5 ps-6 pe-2.5 text-white shadow-[0_24px_50px_-16px_rgba(7,42,32,.8)]">
            <p className="flex items-center gap-2.5 text-sm font-semibold"><span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />Unsaved changes</p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => { setS(base); setErr(""); }} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-white/80 transition-colors hover:bg-white/10 hover:text-white"><Undo2 size={15} />Discard</button>
              <button type="button" disabled={pending} onClick={save} className="btn btn-primary !rounded-full !px-5 !py-2">{pending ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}{t("common.save")}</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
