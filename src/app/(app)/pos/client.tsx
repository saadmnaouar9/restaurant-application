"use client";
import { useMemo, useState, useTransition } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus, Search, Trash2, ShoppingCart, Loader2, UserRound } from "lucide-react";
import { placeOrder } from "@/actions/orders";
import { useT } from "@/components/i18n-client";
import { FoodImage, Modal, cx } from "@/components/ui";
import { Select } from "@/components/select";
import { PaymentModal, type PayState } from "@/components/payment-modal";
import { computeTotals } from "@/lib/pricing";

type Opt = { id: string; name: string; price: number };
type Prod = { id: string; name: string; categoryId: string; price: number; imageUrl: string | null; available: boolean; variations: { id: string; name: string; delta: number }[]; groups: { id: string; name: string; options: Opt[] }[] };
type Line = { key: string; product: Prod; qty: number; variationId: string | null; mods: Opt[]; note: string };

const lineUnit = (l: Line) => l.product.price + (l.product.variations.find((v) => v.id === l.variationId)?.delta ?? 0) + l.mods.reduce((s, m) => s + m.price, 0);

export function PosClient({ tax, categories, products, tables, customers }: {
  tax: { rate: number; inclusive: boolean };
  categories: { id: string; name: string }[]; products: Prod[];
  tables: { id: string; number: number; seats: number; status: string }[];
  customers: { id: string; name: string; phone: string | null; points: number }[];
}) {
  const { t, fmt, currency: cur } = useT();
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<Line[]>([]);
  const [type, setType] = useState<"DINE_IN" | "TAKEAWAY" | "DELIVERY">("DINE_IN");
  const [tableId, setTableId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [cName, setCName] = useState(""); const [cPhone, setCPhone] = useState(""); const [addr, setAddr] = useState("");
  const [notes, setNotes] = useState("");
  const [dKind, setDKind] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [dVal, setDVal] = useState("");
  const [cfg, setCfg] = useState<Prod | null>(null);
  const [pay, setPay] = useState<PayState | null>(null);
  const [err, setErr] = useState(""); const [ok, setOk] = useState("");
  const [pending, start] = useTransition();
  const [mobileCart, setMobileCart] = useState(false);

  const shown = useMemo(() => products.filter((p) => (cat === "all" || p.categoryId === cat) && p.name.toLowerCase().includes(q.toLowerCase())), [products, cat, q]);
  const subtotal = cart.reduce((s, l) => s + lineUnit(l) * l.qty, 0);
  const totals = computeTotals(subtotal, dVal ? { kind: dKind, value: Number(dVal) || 0 } : null, tax.rate, tax.inclusive);
  const count = cart.reduce((s, l) => s + l.qty, 0);
  const qtyIn = (id: string) => cart.filter((l) => l.product.id === id).reduce((n, l) => n + l.qty, 0);

  const addLine = (l: Omit<Line, "key">) => {
    const key = `${l.product.id}|${l.variationId}|${l.mods.map((m) => m.id).sort().join(",")}|${l.note}`;
    setCart((c) => (c.find((x) => x.key === key) ? c.map((x) => (x.key === key ? { ...x, qty: x.qty + l.qty } : x)) : [...c, { ...l, key }]));
  };
  const tap = (p: Prod) => { if (!p.available) return; p.variations.length || p.groups.length ? setCfg(p) : addLine({ product: p, qty: 1, variationId: null, mods: [], note: "" }); };

  const submit = (thenPay: boolean) => {
    setErr(""); setOk("");
    if (type === "DINE_IN" && !tableId) return setErr("Select a table");
    if (type === "DELIVERY" && (!addr.trim() || !cPhone.trim())) return setErr("Delivery needs an address and phone");
    start(async () => {
      const r = await placeOrder({
        type, tableId: type === "DINE_IN" ? tableId : null, customerId: customerId || null,
        customerName: cName || null, customerPhone: cPhone || null, deliveryAddress: addr || null, notes: notes || null,
        discount: dVal ? { kind: dKind, value: Number(dVal) || 0 } : null,
        items: cart.map((l) => ({ productId: l.product.id, quantity: l.qty, variationId: l.variationId, modifierIds: l.mods.map((m) => m.id), note: l.note || null })),
      });
      if (!r.ok) return setErr(r.error);
      setCart([]); setNotes(""); setDVal(""); setTableId(""); setCustomerId(""); setCName(""); setCPhone(""); setAddr(""); setMobileCart(false);
      if (thenPay) setPay({ id: r.id, code: r.code, total: r.total, paid: 0 });
      else setOk(`${r.code} → ${t("kds.title")}`);
    });
  };

  const cartPanel = (
    <div className="flex h-full flex-col">
      <div className="border-b border-line p-4">
        <h2 className="mb-3 font-display text-lg font-semibold">{t("pos.cart")}</h2>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1">
          {(["DINE_IN", "TAKEAWAY", "DELIVERY"] as const).map((k) => (
            <button key={k} onClick={() => setType(k)} className={cx("rounded-lg py-1.5 text-xs font-semibold", type === k ? "bg-white shadow-sm" : "text-muted")}>{t(`type.${k}`)}</button>
          ))}
        </div>
        {type === "DINE_IN" && (
          <Select className="mt-2" value={tableId} onChange={setTableId} placeholder={`${t("pos.table")}…`}
            options={[
              ...tables.map((x) => ({
                value: x.id, label: `Table ${x.number}`, sub: `${x.seats} seats`,
                left: <span className={cx("grid h-9 w-9 place-items-center rounded-xl text-sm font-extrabold", x.status === "AVAILABLE" ? "bg-emerald-50 text-emerald-700" : x.status === "OCCUPIED" ? "bg-forest text-white" : "bg-amber-50 text-amber-700")}>{x.number}</span>,
                right: <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold", x.status === "AVAILABLE" ? "bg-emerald-50 text-emerald-700" : x.status === "OCCUPIED" ? "bg-slate-100 text-slate-600" : "bg-amber-50 text-amber-700")}><span className={cx("h-1.5 w-1.5 rounded-full", x.status === "AVAILABLE" ? "bg-[#19c24f]" : x.status === "OCCUPIED" ? "bg-forest" : "bg-amber-500")} />{t(`tbl.${x.status}`)}</span>,
              })),
            ]} />
        )}
        <Select className="mt-2" value={customerId} onChange={setCustomerId} searchable searchPlaceholder={t("common.search")}
          options={[
            { value: "", label: `${t("pos.customer")} (walk-in)`, left: <span className="grid h-9 w-9 place-items-center rounded-xl bg-paper text-muted"><UserRound size={17} /></span> },
            ...customers.map((c) => ({
              value: c.id, label: c.name, sub: c.phone ?? undefined,
              left: <span className="grid h-9 w-9 place-items-center rounded-full bg-linear-to-br from-brand to-brand-600 text-sm font-bold text-white">{c.name.charAt(0)}</span>,
              right: <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-600">{c.points} pts</span>,
            })),
          ]} />
        {type === "DELIVERY" && (
          <div className="mt-2 space-y-2">
            <input className="input" placeholder={t("common.phone")} value={cPhone} onChange={(e) => setCPhone(e.target.value)} />
            <input className="input" placeholder="Address" value={addr} onChange={(e) => setAddr(e.target.value)} />
            <input className="input" placeholder={t("common.name")} value={cName} onChange={(e) => setCName(e.target.value)} />
          </div>
        )}
      </div>
      <div className="scroll-thin flex-1 space-y-2 overflow-y-auto p-4">
        {cart.length === 0 && <p className="py-10 text-center text-sm text-muted">{t("pos.empty")}</p>}
        <AnimatePresence initial={false}>
          {cart.map((l) => (
            <motion.div key={l.key} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }} className="rounded-xl border border-line p-3">
              <div className="flex justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{l.product.name}</p>
                  <p className="text-xs text-muted">{[l.product.variations.find((v) => v.id === l.variationId)?.name, l.mods.map((m) => m.name).join(", ")].filter(Boolean).join(" · ")}</p>
                  {l.note && <p className="text-xs italic text-terra">“{l.note}”</p>}
                </div>
                <p className="text-sm font-bold">{fmt(lineUnit(l) * l.qty)}</p>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <button className="grid h-7 w-7 place-items-center rounded-lg bg-stone-100" onClick={() => setCart((c) => c.map((x) => (x.key === l.key ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))}><Minus size={14} /></button>
                  <span className="w-7 text-center text-sm font-semibold">{l.qty}</span>
                  <button className="grid h-7 w-7 place-items-center rounded-lg bg-stone-100" onClick={() => setCart((c) => c.map((x) => (x.key === l.key ? { ...x, qty: Math.min(99, x.qty + 1) } : x)))}><Plus size={14} /></button>
                </div>
                <button className="text-muted hover:text-bad" onClick={() => setCart((c) => c.filter((x) => x.key !== l.key))}><Trash2 size={16} /></button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <div className="space-y-2 border-t border-line p-4 text-sm">
        <input className="input" placeholder={t("pos.note")} value={notes} onChange={(e) => setNotes(e.target.value)} />
        <div className="flex gap-2">
          <Select className="w-28" value={dKind} onChange={(v) => setDKind(v as "PERCENT" | "FIXED")} options={[{ value: "PERCENT", label: "% Percent" }, { value: "FIXED", label: `${cur} Fixed` }]} />
          <input className="input" type="number" min="0" placeholder={t("pos.discount")} value={dVal} onChange={(e) => setDVal(e.target.value)} />
        </div>
        <div className="space-y-1 pt-1">
          <div className="flex justify-between text-muted"><span>{t("pos.subtotal")}</span><span>{fmt(subtotal)}</span></div>
          {totals.discount > 0 && <div className="flex justify-between text-ok"><span>{t("pos.discount")}</span><span>−{fmt(totals.discount)}</span></div>}
          <div className="flex justify-between text-muted"><span>{t("pos.tax")} {tax.rate}%{tax.inclusive ? " (incl.)" : ""}</span><span>{fmt(totals.tax)}</span></div>
          <div className="flex justify-between text-lg font-bold"><span>{t("common.total")}</span><span>{fmt(totals.total)}</span></div>
        </div>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-bad">{err}</p>}
        {ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-ok">{ok}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button className="btn btn-dark" disabled={!cart.length || pending} onClick={() => submit(false)}>{pending && <Loader2 size={14} className="animate-spin" />}{t("pos.send")}</button>
          <button className="btn btn-primary" disabled={!cart.length || pending} onClick={() => submit(true)}>{t("pos.pay")}</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="-m-4 flex h-[calc(100vh-57px)] md:-m-8 lg:h-[calc(100vh-88px)]">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="space-y-3 border-b border-line bg-white p-4">
          <div className="relative"><Search size={16} className="absolute start-3 top-3 text-muted" /><input className="input ps-9" placeholder={t("common.search")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="scroll-thin flex gap-2 overflow-x-auto pb-1">
            {[{ id: "all", name: "★" }, ...categories].map((c) => (
              <button key={c.id} onClick={() => setCat(c.id)} className={cx("shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors", cat === c.id ? "bg-brand text-white" : "bg-stone-100 text-muted hover:bg-stone-200")}>{c.name}</button>
            ))}
          </div>
        </div>
        <div className="scroll-thin grid flex-1 auto-rows-max content-start gap-3 overflow-y-auto p-4 [grid-template-columns:repeat(auto-fill,minmax(190px,1fr))]">
          {shown.map((p) => (
            <motion.button key={p.id} whileTap={{ scale: 0.97 }} onClick={() => tap(p)} disabled={!p.available}
              className={cx("group relative flex flex-col rounded-[1.4rem] border border-line bg-white p-2 text-start shadow-[0_1px_2px_rgba(7,42,32,.04),0_12px_28px_-18px_rgba(7,42,32,.25)] transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_18px_36px_-16px_rgba(18,160,109,.45)]", !p.available && "pointer-events-none")}>
              <div className="relative overflow-hidden rounded-[1.1rem]">
                <FoodImage src={p.imageUrl} name={p.name} className={cx("aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.06]", !p.available && "grayscale")} />
                <span className="absolute start-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-xs font-extrabold text-brand-600 shadow-sm backdrop-blur">{fmt(p.price)}</span>
                {qtyIn(p.id) > 0 && <span className="absolute end-2 top-2 grid h-6 min-w-6 place-items-center rounded-full bg-forest px-1.5 text-xs font-bold text-white shadow">{qtyIn(p.id)}</span>}
                {!p.available && <span className="absolute inset-0 grid place-items-center bg-forest/55 text-xs font-bold tracking-wide text-white uppercase">{t("common.unavailable")}</span>}
              </div>
              <div className="flex flex-1 items-end justify-between gap-2 px-1.5 pt-2.5 pb-1">
                <div className="min-w-0">
                  <p className="line-clamp-2 text-[0.92rem] leading-tight font-bold">{p.name}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">{categories.find((c) => c.id === p.categoryId)?.name}</p>
                </div>
                {p.available && <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-white shadow-md shadow-brand/30 transition-transform group-hover:scale-110 group-hover:rotate-90"><Plus size={18} strokeWidth={2.5} /></span>}
              </div>
            </motion.button>
          ))}
        </div>
      </div>
      <aside className="hidden w-[24rem] shrink-0 border-s border-line bg-white xl:block">{cartPanel}</aside>
      <button className="fixed bottom-4 end-4 z-30 flex items-center gap-2 rounded-full bg-brand px-5 py-3 font-semibold text-white shadow-lg xl:hidden" onClick={() => setMobileCart(true)}><ShoppingCart size={18} />{count} · {fmt(totals.total)}</button>
      <AnimatePresence>
        {mobileCart && (
          <motion.div className="fixed inset-0 z-40 bg-black/40 xl:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileCart(false)}>
            <motion.div className="absolute inset-x-0 bottom-0 h-[90vh] overflow-hidden rounded-t-2xl bg-white" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} onClick={(e) => e.stopPropagation()}>{cartPanel}</motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfigModal prod={cfg} onClose={() => setCfg(null)} onAdd={(l) => { addLine(l); setCfg(null); }} />
      <PaymentModal order={pay} onClose={() => setPay(null)} />
    </div>
  );
}

function ConfigModal({ prod, onClose, onAdd }: { prod: Prod | null; onClose: () => void; onAdd: (l: Omit<Line, "key">) => void }) {
  const { fmt } = useT();
  const [vid, setVid] = useState<string | null>(null);
  const [mods, setMods] = useState<Opt[]>([]);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [lastId, setLastId] = useState<string | null>(null);
  if (prod && prod.id !== lastId) { setLastId(prod.id); setVid(prod.variations[0]?.id ?? null); setMods([]); setQty(1); setNote(""); }
  const unit = prod ? prod.price + (prod.variations.find((v) => v.id === vid)?.delta ?? 0) + mods.reduce((s, m) => s + m.price, 0) : 0;
  return (
    <Modal open={!!prod} onClose={onClose} title={prod?.name ?? ""}>
      {prod && (
        <div className="space-y-4">
          {prod.variations.length > 0 && (
            <div><p className="label">Variation</p><div className="flex flex-wrap gap-2">{prod.variations.map((v) => (
              <button key={v.id} onClick={() => setVid(v.id)} className={cx("rounded-xl border-2 px-3 py-2 text-sm font-semibold", vid === v.id ? "border-brand bg-brand-50" : "border-line")}>{v.name}{v.delta ? ` +${fmt(v.delta)}` : ""}</button>
            ))}</div></div>
          )}
          {prod.groups.map((g) => (
            <div key={g.id}><p className="label">{g.name}</p><div className="flex flex-wrap gap-2">{g.options.map((o) => {
              const on = mods.some((m) => m.id === o.id);
              return <button key={o.id} onClick={() => setMods((m) => (on ? m.filter((x) => x.id !== o.id) : [...m, o]))} className={cx("rounded-xl border-2 px-3 py-2 text-sm font-semibold", on ? "border-brand bg-brand-50" : "border-line")}>{o.name}{o.price ? ` +${fmt(o.price)}` : ""}</button>;
            })}</div></div>
          ))}
          <input className="input" placeholder="Note (no onions, well done…)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button className="grid h-9 w-9 place-items-center rounded-lg bg-stone-100" onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus size={16} /></button>
              <span className="w-8 text-center font-bold">{qty}</span>
              <button className="grid h-9 w-9 place-items-center rounded-lg bg-stone-100" onClick={() => setQty((q) => Math.min(99, q + 1))}><Plus size={16} /></button>
            </div>
            <button className="btn btn-primary" onClick={() => onAdd({ product: prod, qty, variationId: vid, mods, note })}>Add · {fmt(unit * qty)}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
