"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Award, Plus, Trash2 } from "lucide-react";
import { deleteCustomer, saveCustomer } from "@/actions/people";
import { useT } from "@/components/i18n-client";
import { Empty, Modal, PageHeader } from "@/components/ui";

type C = { id: string; name: string; phone: string | null; email: string | null; address: string | null; points: number; orders: number; spent: number };

export function CustomersClient({ customers, canDelete }: { customers: C[]; canDelete: boolean }) {
  const { t, fmt } = useT();
  const [q, setQ] = useState("");
  const [c, setC] = useState<Partial<C> | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const shown = customers.filter((x) => (x.name + (x.phone ?? "") + (x.email ?? "")).toLowerCase().includes(q.toLowerCase()));
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok?: () => void) => start(async () => { const r = await fn(); if (!r.ok) setErr(r.error ?? "Error"); else { setErr(""); ok?.(); } });
  return (
    <>
      <PageHeader title={t("nav.customers")}>
        <input className="input w-56" placeholder={t("common.search")} value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn-primary" onClick={() => { setErr(""); setC({ name: "" }); }}><Plus size={16} />{t("common.add")}</button>
      </PageHeader>
      {err && !c && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-bad">{err}</p>}
      <div className="card overflow-x-auto">
        {shown.length === 0 ? <Empty /> : (
          <table className="tbl">
            <thead><tr><th>{t("common.name")}</th><th>{t("common.phone")}</th><th>{t("nav.orders")}</th><th>Spent</th><th>Loyalty</th><th></th></tr></thead>
            <tbody>
              {shown.map((x) => (
                <tr key={x.id}>
                  <td className="font-semibold"><Link href={`/orders?q=${encodeURIComponent(x.name)}`} className="hover:text-brand">{x.name}</Link><div className="text-xs font-normal text-muted">{x.email}</div></td>
                  <td>{x.phone ?? "—"}</td><td>{x.orders}</td><td>{fmt(x.spent)}</td>
                  <td><span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand"><Award size={12} />{x.points} pts</span></td>
                  <td className="whitespace-nowrap text-end">
                    <button className="btn btn-ghost px-2 py-1 text-xs" onClick={() => { setErr(""); setC(x); }}>{t("common.edit")}</button>
                    {canDelete && <button className="ms-1 p-1 text-bad" onClick={() => confirm(`${t("common.delete")} ${x.name}?`) && run(() => deleteCustomer(x.id))}><Trash2 size={14} /></button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Modal open={!!c} onClose={() => setC(null)} title={c?.id ? c.name ?? "" : t("common.add")}>
        {c && (
          <div className="space-y-3">
            <div><label className="label">{t("common.name")}</label><input className="input" value={c.name ?? ""} onChange={(e) => setC({ ...c, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3"><div><label className="label">{t("common.phone")}</label><input className="input" value={c.phone ?? ""} onChange={(e) => setC({ ...c, phone: e.target.value })} /></div><div><label className="label">{t("common.email")}</label><input className="input" value={c.email ?? ""} onChange={(e) => setC({ ...c, email: e.target.value })} /></div></div>
            <div><label className="label">Address</label><input className="input" value={c.address ?? ""} onChange={(e) => setC({ ...c, address: e.target.value })} /></div>
            {err && <p className="text-sm text-bad">{err}</p>}
            <button className="btn btn-primary w-full" disabled={pending} onClick={() => run(() => saveCustomer(c), () => setC(null))}>{t("common.save")}</button>
          </div>
        )}
      </Modal>
    </>
  );
}
