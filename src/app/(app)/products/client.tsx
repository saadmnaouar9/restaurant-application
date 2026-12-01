"use client";
import { useState, useTransition } from "react";
import { Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { deleteCategory, deleteProduct, saveCategory, saveGroup, saveProduct, toggleAvailable } from "@/actions/catalog";
import { useT } from "@/components/i18n-client";
import { Badge, FoodImage, Modal, PageHeader, cx } from "@/components/ui";

type Var = { name: string; priceDelta: number };
type RItem = { ingredientId: string; quantity: number };
type Prod = { id: string; name: string; nameAr: string | null; nameEn: string | null; description: string | null; categoryId: string; price: number; imageUrl: string | null; available: boolean; variations: Var[]; groupIds: string[]; recipe: RItem[]; cost: number };
type Cat = { id: string; name: string; nameAr: string | null; nameEn: string | null; station: string };
type Group = { id: string; name: string; options: { name: string; price: number }[] };
type Ing = { id: string; name: string; unit: string; cost: number };

const blank = (categoryId: string): Prod => ({ id: "", name: "", nameAr: "", nameEn: "", description: "", categoryId, price: 0, imageUrl: null, available: true, variations: [], groupIds: [], recipe: [], cost: 0 });

export function ProductsClient({ categories, products, groups, ingredients }: { categories: Cat[]; products: Prod[]; groups: Group[]; ingredients: Ing[] }) {
  const { t, fmt } = useT();
  const [edit, setEdit] = useState<Prod | null>(null);
  const [catEdit, setCatEdit] = useState<Partial<Cat> | null>(null);
  const [grpEdit, setGrpEdit] = useState<{ id?: string; name: string; options: { name: string; price: number }[] } | null>(null);
  const [filter, setFilter] = useState("all");
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: () => void) => start(async () => { const r = await fn(); if (!r.ok) setErr(r.error ?? "Error"); else { setErr(""); done?.(); } });

  const shown = products.filter((p) => filter === "all" || p.categoryId === filter);
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? "";

  return (
    <>
      <PageHeader title={t("nav.products")}>
        <button className="btn btn-ghost" onClick={() => setGrpEdit({ name: "", options: [{ name: "", price: 0 }] })}>Extras</button>
        <button className="btn btn-ghost" onClick={() => setCatEdit({ station: "KITCHEN" })}><Plus size={16} />Category</button>
        <button className="btn btn-primary" disabled={!categories.length} onClick={() => setEdit(blank(categories[0]?.id ?? ""))}><Plus size={16} />{t("common.add")}</button>
      </PageHeader>
      {err && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-bad">{err}</p>}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {[{ id: "all", name: "All" }, ...categories].map((c) => (
          <span key={c.id} className="group inline-flex items-center">
            <button onClick={() => setFilter(c.id)} className={cx("rounded-full px-4 py-1.5 text-sm font-semibold", filter === c.id ? "bg-charcoal text-white" : "bg-white ring-1 ring-line text-muted")}>{c.name}</button>
            {c.id !== "all" && filter === c.id && (
              <>
                <button className="ms-1 p-1 text-muted hover:text-brand" onClick={() => setCatEdit(categories.find((x) => x.id === c.id)!)}><Pencil size={13} /></button>
                <button className="p-1 text-muted hover:text-bad" onClick={() => confirm("Delete category?") && run(() => deleteCategory(c.id), () => setFilter("all"))}><Trash2 size={13} /></button>
              </>
            )}
          </span>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {shown.map((p) => (
          <div key={p.id} className={cx("card overflow-hidden", !p.available && "opacity-70")}>
            <FoodImage src={p.imageUrl} name={p.name} className="aspect-[4/3] w-full" />
            <div className="p-4">
              <div className="flex items-start justify-between gap-2"><h3 className="font-semibold leading-tight">{p.name}</h3><b className="text-brand">{fmt(p.price)}</b></div>
              <p className="mt-1 text-xs text-muted">{catName(p.categoryId)}</p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                {p.recipe.length > 0 ? <Badge tone="neutral">Cost {fmt(p.cost)} · margin {p.price ? Math.round(((p.price - p.cost) / p.price) * 100) : 0}%</Badge> : <Badge tone="PARTIAL">No recipe</Badge>}
              </div>
              <div className="mt-3 flex items-center justify-between">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={p.available} onChange={(e) => run(() => toggleAvailable(p.id, e.target.checked))} />{p.available ? t("common.available") : t("common.unavailable")}</label>
                <div className="flex gap-1">
                  <button className="rounded-lg p-1.5 hover:bg-stone-100" onClick={() => setEdit(p)}><Pencil size={15} /></button>
                  <button className="rounded-lg p-1.5 text-bad hover:bg-red-50" onClick={() => confirm(`${t("common.delete")} ${p.name}?`) && run(() => deleteProduct(p.id))}><Trash2 size={15} /></button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <ProductModal key={edit?.id ?? "new"} p={edit} onClose={() => setEdit(null)} categories={categories} groups={groups} ingredients={ingredients} />

      <Modal open={!!catEdit} onClose={() => setCatEdit(null)} title="Category">
        {catEdit && (
          <div className="space-y-3">
            <div><label className="label">Nom (FR)</label><input className="input" value={catEdit.name ?? ""} onChange={(e) => setCatEdit({ ...catEdit, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">العربية</label><input className="input" dir="rtl" value={catEdit.nameAr ?? ""} onChange={(e) => setCatEdit({ ...catEdit, nameAr: e.target.value })} /></div>
              <div><label className="label">English</label><input className="input" value={catEdit.nameEn ?? ""} onChange={(e) => setCatEdit({ ...catEdit, nameEn: e.target.value })} /></div>
            </div>
            <div><label className="label">Kitchen station</label><select className="input" value={catEdit.station} onChange={(e) => setCatEdit({ ...catEdit, station: e.target.value })}>{["KITCHEN", "GRILL", "BAR", "DESSERT"].map((s) => <option key={s}>{s}</option>)}</select></div>
            {err && <p className="text-sm text-bad">{err}</p>}
            <button className="btn btn-primary w-full" disabled={pending} onClick={() => run(() => saveCategory({ ...catEdit, name: catEdit.name ?? "" }), () => setCatEdit(null))}>{t("common.save")}</button>
          </div>
        )}
      </Modal>

      <Modal open={!!grpEdit} onClose={() => setGrpEdit(null)} title="Extras & modifiers">
        {grpEdit && (
          <div className="space-y-3">
            {groups.length > 0 && <div className="flex flex-wrap gap-1.5">{groups.map((g) => <button key={g.id} className="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold hover:bg-brand-50" onClick={() => setGrpEdit({ id: g.id, name: g.name, options: g.options })}>{g.name}</button>)}</div>}
            <div><label className="label">Group name</label><input className="input" value={grpEdit.name} onChange={(e) => setGrpEdit({ ...grpEdit, name: e.target.value })} /></div>
            {grpEdit.options.map((o, i) => (
              <div key={i} className="flex gap-2">
                <input className="input" placeholder="Option" value={o.name} onChange={(e) => setGrpEdit({ ...grpEdit, options: grpEdit.options.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                <input className="input w-28" type="number" min="0" step="0.5" value={o.price} onChange={(e) => setGrpEdit({ ...grpEdit, options: grpEdit.options.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)) })} />
                <button onClick={() => setGrpEdit({ ...grpEdit, options: grpEdit.options.filter((_, j) => j !== i) })}><X size={16} /></button>
              </div>
            ))}
            <button className="btn btn-ghost" onClick={() => setGrpEdit({ ...grpEdit, options: [...grpEdit.options, { name: "", price: 0 }] })}><Plus size={14} />Option</button>
            {err && <p className="text-sm text-bad">{err}</p>}
            <button className="btn btn-primary w-full" disabled={pending} onClick={() => run(() => saveGroup(grpEdit), () => setGrpEdit(null))}>{t("common.save")}</button>
          </div>
        )}
      </Modal>
    </>
  );
}

function ProductModal({ p, onClose, categories, groups, ingredients }: { p: Prod | null; onClose: () => void; categories: Cat[]; groups: Group[]; ingredients: Ing[] }) {
  const { t, fmt } = useT();
  const [f, setF] = useState<Prod | null>(p);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const [up, setUp] = useState(false);
  if (!p || !f) return <Modal open={false} onClose={onClose} title="" children={null} />;
  const set = (patch: Partial<Prod>) => setF({ ...f, ...patch });
  const cost = f.recipe.reduce((s, r) => s + r.quantity * (ingredients.find((i) => i.id === r.ingredientId)?.cost ?? 0), 0);

  const upload = async (file: File) => {
    setUp(true); setErr("");
    const fd = new FormData(); fd.append("file", file);
    const r = await fetch("/api/upload", { method: "POST", body: fd });
    const j = await r.json();
    setUp(false);
    if (!r.ok) return setErr(j.error); set({ imageUrl: j.url });
  };
  const save = () => start(async () => {
    const r = await saveProduct({ ...f, id: f.id || null });
    if (!r.ok) setErr(r.error); else onClose();
  });

  return (
    <Modal open onClose={onClose} title={f.id ? f.name : t("common.add")} wide>
      <div className="space-y-4">
        <div className="flex gap-4">
          <div className="relative w-32 shrink-0">
            <FoodImage src={f.imageUrl} name={f.name || "?"} className="h-32 w-32 rounded-xl" />
            <label className="btn btn-ghost absolute inset-x-0 -bottom-3 cursor-pointer px-2 py-1 text-xs"><Upload size={12} />{up ? "…" : "Photo"}<input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>
          </div>
          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className="label">{t("common.name")} (FR)</label><input className="input" value={f.name} onChange={(e) => set({ name: e.target.value })} /></div>
            <div><label className="label">العربية</label><input className="input" dir="rtl" value={f.nameAr ?? ""} onChange={(e) => set({ nameAr: e.target.value })} /></div>
            <div><label className="label">English</label><input className="input" value={f.nameEn ?? ""} onChange={(e) => set({ nameEn: e.target.value })} /></div>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><label className="label">{t("common.price")}</label><input className="input" type="number" min="0" step="0.5" value={f.price} onChange={(e) => set({ price: Number(e.target.value) })} /></div>
          <div><label className="label">Category</label><select className="input" value={f.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <label className="mt-6 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={f.available} onChange={(e) => set({ available: e.target.checked })} />{t("common.available")}</label>
        </div>
        <div><label className="label">Description</label><textarea className="input" rows={2} value={f.description ?? ""} onChange={(e) => set({ description: e.target.value })} /></div>

        <div>
          <div className="mb-1 flex items-center justify-between"><p className="label !mb-0">Variations (size…)</p><button className="text-xs font-semibold text-brand" onClick={() => set({ variations: [...f.variations, { name: "", priceDelta: 0 }] })}>+ add</button></div>
          {f.variations.map((v, i) => (
            <div key={i} className="mb-2 flex gap-2">
              <input className="input" placeholder="Name" value={v.name} onChange={(e) => set({ variations: f.variations.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
              <input className="input w-28" type="number" step="0.5" value={v.priceDelta} onChange={(e) => set({ variations: f.variations.map((x, j) => (j === i ? { ...x, priceDelta: Number(e.target.value) } : x)) })} />
              <button onClick={() => set({ variations: f.variations.filter((_, j) => j !== i) })}><X size={16} /></button>
            </div>
          ))}
        </div>
        {groups.length > 0 && (
          <div><p className="label">Extras</p><div className="flex flex-wrap gap-2">{groups.map((g) => {
            const on = f.groupIds.includes(g.id);
            return <button key={g.id} onClick={() => set({ groupIds: on ? f.groupIds.filter((x) => x !== g.id) : [...f.groupIds, g.id] })} className={cx("rounded-xl border-2 px-3 py-1.5 text-sm font-semibold", on ? "border-brand bg-brand-50" : "border-line")}>{g.name}</button>;
          })}</div></div>
        )}
        <div>
          <div className="mb-1 flex items-center justify-between"><p className="label !mb-0">Recipe (stock deducted per dish sold) · cost {fmt(cost)}</p>
            <button className="text-xs font-semibold text-brand" onClick={() => ingredients[0] && set({ recipe: [...f.recipe, { ingredientId: ingredients.find((i) => !f.recipe.some((r) => r.ingredientId === i.id))?.id ?? ingredients[0].id, quantity: 0.1 }] })}>+ ingredient</button></div>
          {f.recipe.map((r, i) => (
            <div key={i} className="mb-2 flex gap-2">
              <select className="input" value={r.ingredientId} onChange={(e) => set({ recipe: f.recipe.map((x, j) => (j === i ? { ...x, ingredientId: e.target.value } : x)) })}>{ingredients.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.unit})</option>)}</select>
              <input className="input w-28" type="number" min="0" step="0.01" value={r.quantity} onChange={(e) => set({ recipe: f.recipe.map((x, j) => (j === i ? { ...x, quantity: Number(e.target.value) } : x)) })} />
              <button onClick={() => set({ recipe: f.recipe.filter((_, j) => j !== i) })}><X size={16} /></button>
            </div>
          ))}
        </div>
        {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-bad">{err}</p>}
        <div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={onClose}>{t("common.cancel")}</button><button className="btn btn-primary" disabled={pending || !f.name} onClick={save}>{t("common.save")}</button></div>
      </div>
    </Modal>
  );
}
