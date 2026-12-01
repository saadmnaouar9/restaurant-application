"use client";
import { useMemo, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Boxes, Check, Flame, Mail, Pencil, Phone, Plus, Search, SlidersHorizontal, Trash2, Truck, Wallet, X, ShoppingCart } from "lucide-react";
import { adjustStock, cancelPurchase, createPurchase, deleteIngredient, receivePurchase, saveIngredient, saveSupplier } from "@/actions/inventory";
import { useT } from "@/components/i18n-client";
import { Empty, Modal, PageHeader, Stat, cx } from "@/components/ui";

type Ing = { id: string; name: string; unit: string; stock: number; min: number; cost: number; supplierId: string | null; used7: number; wasted7: number };
type Sup = { id: string; name: string; phone: string | null; email: string | null };
type Po = { id: string; supplier: string; status: string; total: number; at: string; items: string[] };
type Mv = { id: string; name: string; unit: string; type: string; qty: number; reason: string | null; at: string };
const TABS = [
  { k: "stock", label: "Stock", icon: Boxes }, { k: "purchases", label: "Purchases", icon: ShoppingCart },
  { k: "suppliers", label: "Suppliers", icon: Truck }, { k: "movements", label: "Movements", icon: SlidersHorizontal },
] as const;
type Tab = (typeof TABS)[number]["k"];

const level = (i: Ing) => (i.stock <= i.min ? "low" : i.stock <= i.min * 1.5 ? "warn" : "ok");
const LV = {
  low: { bar: "from-red-400 to-red-500", text: "text-bad", pill: "bg-red-50 text-red-600 ring-red-200" },
  warn: { bar: "from-amber-300 to-amber-500", text: "text-amber-700", pill: "bg-amber-50 text-amber-700 ring-amber-200" },
  ok: { bar: "from-emerald-300 to-brand", text: "text-ink", pill: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
};
const PO_TONE: Record<string, string> = { ORDERED: "bg-amber-50 text-amber-700 ring-amber-200", RECEIVED: "bg-emerald-50 text-emerald-700 ring-emerald-200", CANCELLED: "bg-slate-100 text-slate-500 ring-slate-200", DRAFT: "bg-slate-100 text-slate-500 ring-slate-200" };
const num = (n: number) => +n.toFixed(2);

export function InventoryClient({ ingredients, suppliers, purchases, moves }: { ingredients: Ing[]; suppliers: Sup[]; purchases: Po[]; moves: Mv[] }) {
  const { t, fmt } = useT();
  const [tab, setTab] = useState<Tab>("stock");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "low" | "ok">("all");
  const [ing, setIng] = useState<(Partial<Ing> & { name: string }) | null>(null);
  const [adj, setAdj] = useState<{ ingredientId: string; type: "WASTE" | "ADJUSTMENT"; quantity: string; reason: string } | null>(null);
  const [sup, setSup] = useState<Partial<Sup> | null>(null);
  const [po, setPo] = useState<{ supplierId: string; items: { ingredientId: string; quantity: number; unitCost: number }[] } | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok?: () => void) => start(async () => { const r = await fn(); if (!r.ok) setErr(r.error ?? "Error"); else { setErr(""); ok?.(); } });

  const low = ingredients.filter((i) => i.stock <= i.min);
  const value = ingredients.reduce((s, i) => s + i.stock * i.cost, 0);
  const used7 = ingredients.reduce((s, i) => s + i.used7 * i.cost, 0);
  const waste7 = ingredients.reduce((s, i) => s + i.wasted7 * i.cost, 0);
  const supName = (id: string | null) => suppliers.find((s) => s.id === id)?.name;
  const rows = useMemo(() => ingredients.filter((i) => i.name.toLowerCase().includes(q.toLowerCase()) && (filter === "all" || (filter === "low" ? i.stock <= i.min : i.stock > i.min))), [ingredients, q, filter]);
  const E = err ? <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-bad ring-1 ring-red-100">{err}</p> : null;

  // pre-fill a purchase order from everything that is low for the first low item's supplier
  const orderLow = () => {
    const sid = low[0].supplierId ?? suppliers[0]?.id; if (!sid) { setErr("Add a supplier first"); setTab("suppliers"); return; }
    const items = low.filter((i) => (i.supplierId ?? suppliers[0]?.id) === sid).map((i) => ({ ingredientId: i.id, quantity: Math.max(1, Math.ceil(i.min * 3 - i.stock)), unitCost: i.cost }));
    setErr(""); setTab("purchases"); setPo({ supplierId: sid, items });
  };

  return (
    <>
      <PageHeader title={t("nav.inventory")} sub="Ingredients, purchasing and waste in one place">
        {tab === "stock" && <button className="btn btn-primary" onClick={() => { setErr(""); setIng({ name: "", unit: "kg", min: 0, cost: 0, supplierId: null, stock: 0 }); }}><Plus size={16} />{t("common.add")}</button>}
        {tab === "suppliers" && <button className="btn btn-primary" onClick={() => { setErr(""); setSup({ name: "" }); }}><Plus size={16} />{t("common.add")}</button>}
        {tab === "purchases" && <button className="btn btn-primary" disabled={!suppliers.length || !ingredients.length} onClick={() => { setErr(""); setPo({ supplierId: suppliers[0].id, items: [{ ingredientId: ingredients[0].id, quantity: 1, unitCost: ingredients[0].cost }] }); }}><Plus size={16} />Purchase order</button>}
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat featured label="Stock value" value={fmt(value)} hint={`${ingredients.length} ingredients`} icon={<Wallet size={22} />} />
        <Stat label="Ingredients tracked" value={String(ingredients.length)} hint={`${suppliers.length} suppliers`} icon={<Boxes size={22} />} tone="dark" />
        <Stat label={t("inv.low")} value={String(low.length)} hint={low.length ? "needs restocking" : "all stocked"} icon={<AlertTriangle size={22} />} tone={low.length ? "terra" : "green"} />
        <Stat label="Used · 7 days" value={fmt(used7)} hint={`waste ${fmt(waste7)}`} icon={<Flame size={22} />} tone="green" />
      </div>

      {low.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 flex flex-wrap items-center gap-4 rounded-3xl border border-amber-200 bg-linear-to-r from-amber-50 to-white p-4 sm:p-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-700"><AlertTriangle size={22} /></span>
          <div className="min-w-0 flex-1">
            <p className="font-bold text-amber-900">{low.length} {low.length > 1 ? "ingredients are" : "ingredient is"} running low</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {low.map((i) => <span key={i.id} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">{i.name} · {num(i.stock)} {i.unit}</span>)}
            </div>
          </div>
          <button className="btn btn-primary" onClick={orderLow}><ShoppingCart size={16} />Create purchase order</button>
        </motion.div>
      )}

      <div className="mt-5 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 rounded-2xl border border-line bg-white p-1 shadow-sm">
          {TABS.map((x) => (
            <button key={x.k} onClick={() => { setTab(x.k); setErr(""); }} className={cx("relative flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors", tab === x.k ? "text-white" : "text-muted hover:bg-paper")}>
              {tab === x.k && <motion.span layoutId="inv-tab" className="absolute inset-0 rounded-xl bg-forest shadow" transition={{ type: "spring", damping: 28, stiffness: 380 }} />}
              <x.icon size={16} className="relative" /><span className="relative">{x.label}</span>
            </button>
          ))}
        </div>
        {tab === "stock" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative"><Search size={16} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-muted" /><input className="input !rounded-full ps-10 sm:w-60" placeholder={t("common.search")} value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <div className="flex gap-1 rounded-full border border-line bg-white p-1">
              {([["all", "All"], ["low", t("inv.low")], ["ok", "In stock"]] as const).map(([k, l]) => <button key={k} onClick={() => setFilter(k)} className={cx("rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors", filter === k ? "bg-brand-50 text-brand-600" : "text-muted hover:text-ink")}>{l}</button>)}
            </div>
          </div>
        )}
      </div>
      {err && tab !== "stock" && !ing && !sup && !po && <div className="mb-3">{E}</div>}

      {tab === "stock" && (
        <div className="card overflow-hidden">
          {rows.length === 0 ? <Empty text="No ingredient matches" icon={<Search size={26} />} /> : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>Ingredient</th><th className="min-w-56">Stock level</th><th>Min</th><th>Cost / unit</th><th>7d used</th><th>7d waste</th><th></th></tr></thead>
                <tbody>
                  {rows.map((i) => {
                    const lv = level(i), pct = i.min > 0 ? Math.min(100, (i.stock / (i.min * 3)) * 100) : 100;
                    return (
                      <tr key={i.id}>
                        <td>
                          <div className="flex items-center gap-3">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-linear-to-br from-emerald-100 to-teal-50 text-base font-extrabold text-brand-600">{i.name.charAt(0)}</span>
                            <div className="min-w-0"><p className="font-bold leading-tight">{i.name}</p><p className="truncate text-xs text-muted">{supName(i.supplierId) ?? "No supplier"}</p></div>
                          </div>
                        </td>
                        <td>
                          <div className="flex items-center justify-between gap-3"><span className={cx("font-extrabold tabular-nums", LV[lv].text)}>{num(i.stock)} <span className="text-xs font-semibold text-muted">{i.unit}</span></span>{lv !== "ok" && <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset", LV[lv].pill)}>{lv === "low" ? t("inv.low") : "Soon"}</span>}</div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-100"><motion.div initial={{ width: 0 }} animate={{ width: `${Math.max(4, pct)}%` }} transition={{ duration: 0.7, ease: "easeOut" }} className={cx("h-full rounded-full bg-linear-to-r", LV[lv].bar)} /></div>
                        </td>
                        <td className="text-muted tabular-nums">{i.min} {i.unit}</td>
                        <td className="font-semibold tabular-nums">{fmt(i.cost)}</td>
                        <td className="tabular-nums">{i.used7 ? num(i.used7) : <span className="text-stone-300">—</span>}</td>
                        <td className="tabular-nums">{i.wasted7 ? <span className="font-semibold text-bad">{num(i.wasted7)}</span> : <span className="text-stone-300">—</span>}</td>
                        <td>
                          <div className="flex justify-end gap-1">
                            <button title="Waste / stock count" className="grid h-9 w-9 place-items-center rounded-xl text-muted transition-colors hover:bg-amber-50 hover:text-amber-700" onClick={() => { setErr(""); setAdj({ ingredientId: i.id, type: "WASTE", quantity: "", reason: "" }); }}><SlidersHorizontal size={16} /></button>
                            <button title={t("common.edit")} className="grid h-9 w-9 place-items-center rounded-xl text-muted transition-colors hover:bg-brand-50 hover:text-brand-600" onClick={() => { setErr(""); setIng(i); }}><Pencil size={16} /></button>
                            <button title={t("common.delete")} className="grid h-9 w-9 place-items-center rounded-xl text-muted transition-colors hover:bg-red-50 hover:text-bad" onClick={() => confirm(`${t("common.delete")} ${i.name}?`) && run(() => deleteIngredient(i.id))}><Trash2 size={16} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {err && <div className="border-t border-line p-4">{E}</div>}
        </div>
      )}

      {tab === "purchases" && (
        <div className="grid gap-3 lg:grid-cols-2">
          {purchases.length === 0 && <div className="card lg:col-span-2"><Empty text="No purchase orders yet" icon={<ShoppingCart size={26} />} /></div>}
          {purchases.map((p) => (
            <div key={p.id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Truck size={20} /></span>
                  <div><p className="font-bold leading-tight">{p.supplier}</p><p className="text-xs text-muted">{new Date(p.at).toLocaleDateString()} · PO {p.id.slice(-6).toUpperCase()}</p></div></div>
                <span className={cx("rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset", PO_TONE[p.status] ?? PO_TONE.DRAFT)}>{p.status}</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">{p.items.map((it, k) => <span key={k} className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-stone-600 ring-1 ring-line">{it}</span>)}</div>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
                <p className="text-lg font-extrabold">{fmt(p.total)}</p>
                {p.status === "ORDERED" && <div className="flex gap-2"><button className="btn btn-primary !py-2" disabled={pending} onClick={() => run(() => receivePurchase(p.id))}><Check size={15} />Receive</button><button className="btn btn-danger !py-2" onClick={() => run(() => cancelPurchase(p.id))}>{t("common.cancel")}</button></div>}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "suppliers" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {suppliers.length === 0 && <div className="card sm:col-span-2 xl:col-span-3"><Empty text="No suppliers yet" icon={<Truck size={26} />} /></div>}
          {suppliers.map((x) => {
            const n = ingredients.filter((i) => i.supplierId === x.id).length;
            return (
              <div key={x.id} className="card group p-5 hover:-translate-y-0.5 hover:shadow-lg">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-linear-to-br from-brand to-brand-600 text-lg font-extrabold text-white shadow-md shadow-brand/30">{x.name.charAt(0)}</span>
                    <div><p className="font-bold leading-tight">{x.name}</p><p className="text-xs text-muted">{n} ingredient{n === 1 ? "" : "s"}</p></div></div>
                  <button className="grid h-9 w-9 place-items-center rounded-xl text-muted transition-colors hover:bg-brand-50 hover:text-brand-600" onClick={() => { setErr(""); setSup(x); }} title={t("common.edit")}><Pencil size={16} /></button>
                </div>
                <div className="mt-4 space-y-2 text-sm">
                  <p className="flex items-center gap-2.5 text-stone-600"><Phone size={15} className="text-muted" />{x.phone ?? <span className="text-stone-300">—</span>}</p>
                  <p className="flex items-center gap-2.5 text-stone-600"><Mail size={15} className="text-muted" /><span className="truncate">{x.email ?? <span className="text-stone-300">—</span>}</span></p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "movements" && (
        <div className="card overflow-hidden">
          {moves.length === 0 ? <Empty /> : (
            <ul className="divide-y divide-line/70">
              {moves.map((m) => (
                <li key={m.id} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-paper/70">
                  <span className={cx("grid h-10 w-10 shrink-0 place-items-center rounded-xl", m.qty < 0 ? "bg-red-50 text-bad" : "bg-emerald-50 text-ok")}>{m.qty < 0 ? <ArrowDownRight size={18} /> : <ArrowUpRight size={18} />}</span>
                  <div className="min-w-0 flex-1"><p className="font-bold leading-tight">{m.name}</p><p className="truncate text-xs text-muted">{m.type.toLowerCase()}{m.reason ? ` · ${m.reason}` : ""}</p></div>
                  <div className="text-end"><p className={cx("font-extrabold tabular-nums", m.qty < 0 ? "text-bad" : "text-ok")}>{m.qty > 0 ? "+" : ""}{+m.qty.toFixed(3)} <span className="text-xs font-semibold">{m.unit}</span></p><p className="text-xs text-muted">{new Date(m.at).toLocaleString()}</p></div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Modal open={!!ing} onClose={() => setIng(null)} title={ing?.id ? ing.name : "Ingredient"}>
        {ing && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2"><label className="label">{t("common.name")}</label><input className="input" value={ing.name} onChange={(e) => setIng({ ...ing, name: e.target.value })} /></div>
              <div><label className="label">Unit</label><input className="input" value={ing.unit ?? ""} onChange={(e) => setIng({ ...ing, unit: e.target.value })} /></div>
              {!ing.id && <div><label className="label">Opening stock</label><input className="input" type="number" min="0" value={ing.stock ?? 0} onChange={(e) => setIng({ ...ing, stock: Number(e.target.value) })} /></div>}
              <div><label className="label">Low-stock alert at</label><input className="input" type="number" min="0" value={ing.min ?? 0} onChange={(e) => setIng({ ...ing, min: Number(e.target.value) })} /></div>
              <div><label className="label">Cost / unit</label><input className="input" type="number" min="0" step="0.01" value={ing.cost ?? 0} onChange={(e) => setIng({ ...ing, cost: Number(e.target.value) })} /></div>
              <div className="col-span-3"><label className="label">Supplier</label><select className="input" value={ing.supplierId ?? ""} onChange={(e) => setIng({ ...ing, supplierId: e.target.value || null })}><option value="">—</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            </div>
            {E}
            <button className="btn btn-primary w-full" disabled={pending} onClick={() => run(() => saveIngredient({ id: ing.id, name: ing.name, unit: ing.unit, minStock: ing.min ?? 0, costPerUnit: ing.cost ?? 0, supplierId: ing.supplierId, stock: ing.stock }), () => setIng(null))}>{t("common.save")}</button>
          </div>
        )}
      </Modal>

      <Modal open={!!adj} onClose={() => setAdj(null)} title="Waste / stock count">
        {adj && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1">{(["WASTE", "ADJUSTMENT"] as const).map((x) => <button key={x} onClick={() => setAdj({ ...adj, type: x })} className={cx("rounded-lg py-1.5 text-sm font-semibold", adj.type === x ? "bg-white shadow-sm" : "text-muted")}>{x === "WASTE" ? "Record waste" : "Correct (±)"}</button>)}</div>
            <div><label className="label">{t("common.quantity")} {adj.type === "ADJUSTMENT" && "(negative to remove)"}</label><input className="input" type="number" step="0.01" value={adj.quantity} onChange={(e) => setAdj({ ...adj, quantity: e.target.value })} /></div>
            <div><label className="label">Reason</label><input className="input" placeholder="Spoiled, dropped, recount…" value={adj.reason} onChange={(e) => setAdj({ ...adj, reason: e.target.value })} /></div>
            {E}
            <button className="btn btn-primary w-full" disabled={pending} onClick={() => run(() => adjustStock({ ...adj, quantity: Number(adj.quantity) }), () => setAdj(null))}>{t("common.save")}</button>
          </div>
        )}
      </Modal>

      <Modal open={!!sup} onClose={() => setSup(null)} title="Supplier">
        {sup && (
          <div className="space-y-3">
            <div><label className="label">{t("common.name")}</label><input className="input" value={sup.name ?? ""} onChange={(e) => setSup({ ...sup, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3"><div><label className="label">{t("common.phone")}</label><input className="input" value={sup.phone ?? ""} onChange={(e) => setSup({ ...sup, phone: e.target.value })} /></div><div><label className="label">{t("common.email")}</label><input className="input" value={sup.email ?? ""} onChange={(e) => setSup({ ...sup, email: e.target.value })} /></div></div>
            {E}
            <button className="btn btn-primary w-full" onClick={() => run(() => saveSupplier(sup), () => setSup(null))}>{t("common.save")}</button>
          </div>
        )}
      </Modal>

      <Modal open={!!po} onClose={() => setPo(null)} title="Purchase order" wide>
        {po && (
          <div className="space-y-3">
            <select className="input" value={po.supplierId} onChange={(e) => setPo({ ...po, supplierId: e.target.value })}>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            {po.items.map((it, i) => (
              <div key={i} className="flex gap-2">
                <select className="input" value={it.ingredientId} onChange={(e) => setPo({ ...po, items: po.items.map((x, j) => (j === i ? { ...x, ingredientId: e.target.value, unitCost: ingredients.find((g) => g.id === e.target.value)?.cost ?? 0 } : x)) })}>{ingredients.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.unit})</option>)}</select>
                <input className="input w-24" type="number" min="0" step="0.1" value={it.quantity} onChange={(e) => setPo({ ...po, items: po.items.map((x, j) => (j === i ? { ...x, quantity: Number(e.target.value) } : x)) })} />
                <input className="input w-24" type="number" min="0" step="0.01" value={it.unitCost} onChange={(e) => setPo({ ...po, items: po.items.map((x, j) => (j === i ? { ...x, unitCost: Number(e.target.value) } : x)) })} />
                <button onClick={() => setPo({ ...po, items: po.items.filter((_, j) => j !== i) })}><X size={16} /></button>
              </div>
            ))}
            <button className="btn btn-ghost" onClick={() => setPo({ ...po, items: [...po.items, { ingredientId: ingredients[0].id, quantity: 1, unitCost: ingredients[0].cost }] })}><Plus size={14} />Line</button>
            <p className="text-right font-bold">{fmt(po.items.reduce((s, i) => s + i.quantity * i.unitCost, 0))}</p>
            {E}
            <button className="btn btn-primary w-full" disabled={pending} onClick={() => run(() => createPurchase(po), () => setPo(null))}>Create</button>
          </div>
        )}
      </Modal>
    </>
  );
}
