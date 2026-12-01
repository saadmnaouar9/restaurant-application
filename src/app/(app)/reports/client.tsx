"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { addExpense, deleteExpense } from "@/actions/admin";
import { BarsChart, Donut, RevenueChart } from "@/components/charts";
import { useT } from "@/components/i18n-client";
import { DateTimePicker } from "@/components/date-time-picker";
import { Empty, Modal, PageHeader, Stat } from "@/components/ui";
import { CircleDollarSign, Receipt, Scale, Wallet } from "lucide-react";

type Day = { label: string; revenue: number; orders: number };

export function ReportsClient({ from, to, daily, top, orders, discounts, payments, monthly, pl, expenses }: {
  from: string; to: string; daily: Day[]; top: { name: string; qty: number; revenue: number }[]; orders: number; discounts: number;
  payments: { method: string; amount: number; count: number }[]; monthly: Day[];
  pl: { revenue: number; tax: number; net: number; cogs: number; expenses: number; profit: number };
  expenses: { id: string; label: string; category: string; amount: number; date: string }[];
}) {
  const { t, fmt } = useT();
  const router = useRouter();
  const [f, setF] = useState(from); const [e, setE] = useState(to);
  const [exp, setExp] = useState<{ label: string; category: string; amount: string; date: string } | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok?: () => void) => start(async () => { const r = await fn(); if (!r.ok) setErr(r.error ?? "Error"); else { setErr(""); ok?.(); } });
  const row = (label: string, v: number, strong = false, neg = false) => (
    <div className={`flex justify-between py-2 ${strong ? "border-t border-line text-base font-bold" : "text-sm"}`}><span className={strong ? "" : "text-muted"}>{label}</span><span className={v < 0 || neg ? "text-bad" : strong ? "text-ok" : ""}>{neg ? "−" : ""}{fmt(Math.abs(v))}</span></div>
  );
  return (
    <>
      <PageHeader title={t("reports.title")}>
        <DateTimePicker className="w-48" value={f} onChange={setF} />
        <DateTimePicker className="w-48" value={e} onChange={setE} />
        <button className="btn btn-dark" onClick={() => router.push(`/reports?from=${f}&to=${e}`)}>OK</button>
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Revenue" value={fmt(pl.revenue)} hint={`${orders} orders`} icon={<CircleDollarSign size={20} />} />
        <Stat label="COGS (recipes)" value={fmt(pl.cogs)} icon={<Receipt size={20} />} tone="dark" />
        <Stat label="Expenses" value={fmt(pl.expenses)} icon={<Wallet size={20} />} tone="terra" />
        <Stat label="Profit" value={fmt(pl.profit)} icon={<Scale size={20} />} tone="green" />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <section className="card p-5 xl:col-span-2"><h2 className="mb-3 font-semibold">Daily sales</h2><RevenueChart data={daily} /></section>
        <section className="card p-5">
          <h2 className="mb-2 font-semibold">Profit & loss</h2>
          {row("Revenue (incl. tax)", pl.revenue)}{row("Tax collected", pl.tax, false, true)}{row("Net sales", pl.net)}{row("Cost of goods", pl.cogs, false, true)}{row("Expenses", pl.expenses, false, true)}{row("Profit", pl.profit, true)}
          {discounts > 0 && <p className="mt-2 text-xs text-muted">Discounts given: {fmt(discounts)}</p>}
        </section>
        <section className="card p-5"><h2 className="mb-3 font-semibold">Payment methods</h2>{payments.length ? <Donut data={payments.map((p) => ({ name: `${t(`pay.${p.method}`)} · ${fmt(p.amount)}`, value: p.count }))} /> : <Empty />}</section>
        <section className="card p-5"><h2 className="mb-3 font-semibold">Best-selling dishes</h2>
          <ol className="space-y-2 text-sm">{top.map((d, i) => <li key={d.name} className="flex justify-between"><span>{i + 1}. {d.name}</span><span className="text-muted">{d.qty} · {fmt(d.revenue)}</span></li>)}</ol>{!top.length && <Empty />}</section>
        <section className="card p-5"><h2 className="mb-3 font-semibold">Monthly sales</h2><BarsChart data={[...monthly].reverse().map((m) => ({ label: m.label, revenue: m.revenue }))} x="label" y="revenue" /></section>
      </div>
      <section className="card mt-4 overflow-x-auto">
        <div className="flex items-center justify-between p-5 pb-2"><h2 className="font-semibold">Expenses</h2><button className="btn btn-primary" onClick={() => { setErr(""); setExp({ label: "", category: "Charges", amount: "", date: new Date().toISOString().slice(0, 10) }); }}><Plus size={16} />{t("common.add")}</button></div>
        {expenses.length === 0 ? <Empty /> : (
          <table className="tbl"><thead><tr><th>{t("common.date")}</th><th>{t("common.name")}</th><th>Category</th><th>{t("common.price")}</th><th></th></tr></thead><tbody>
            {expenses.map((x) => <tr key={x.id}><td className="text-muted">{new Date(x.date).toLocaleDateString()}</td><td className="font-semibold">{x.label}</td><td>{x.category}</td><td>{fmt(x.amount)}</td><td className="text-end"><button className="p-1 text-bad" onClick={() => confirm("Delete?") && run(() => deleteExpense(x.id))}><Trash2 size={14} /></button></td></tr>)}
          </tbody></table>
        )}
      </section>
      <Modal open={!!exp} onClose={() => setExp(null)} title="Expense">
        {exp && (
          <div className="space-y-3">
            <div><label className="label">{t("common.name")}</label><input className="input" value={exp.label} onChange={(x) => setExp({ ...exp, label: x.target.value })} /></div>
            <div className="grid grid-cols-3 gap-3">
              <div><label className="label">Category</label><input className="input" value={exp.category} onChange={(x) => setExp({ ...exp, category: x.target.value })} /></div>
              <div><label className="label">{t("common.price")}</label><input className="input" type="number" min="0" value={exp.amount} onChange={(x) => setExp({ ...exp, amount: x.target.value })} /></div>
              <div><label className="label">{t("common.date")}</label><DateTimePicker value={exp.date} onChange={(v) => setExp({ ...exp, date: v })} /></div>
            </div>
            {err && <p className="text-sm text-bad">{err}</p>}
            <button className="btn btn-primary w-full" disabled={pending} onClick={() => run(() => addExpense({ ...exp, amount: Number(exp.amount) }), () => setExp(null))}>{t("common.save")}</button>
          </div>
        )}
      </Modal>
    </>
  );
}
