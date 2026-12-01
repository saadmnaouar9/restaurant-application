"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Banknote, CreditCard, Printer, Users } from "lucide-react";
import { payOrder } from "@/actions/orders";
import { Modal, cx } from "./ui";
import { useT } from "./i18n-client";

export type PayState = { id: string; code: string; total: number; paid: number };

/** Records real payments against an order. Card payments require the terminal's approval reference — no gateway is simulated. */
export function PaymentModal({ order, onClose, onDone }: { order: PayState | null; onClose: () => void; onDone?: () => void }) {
  const { t, fmt } = useT();
  const [paid, setPaid] = useState(0);
  const [method, setMethod] = useState<"CASH" | "CARD">("CASH");
  const [amount, setAmount] = useState("");
  const [tendered, setTendered] = useState("");
  const [ref, setRef] = useState("");
  const [shares, setShares] = useState(1);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const due = order ? Math.max(0, Math.round((order.total - paid) * 100) / 100) : 0;

  useEffect(() => { if (order) { setPaid(order.paid); setAmount(String(Math.max(0, order.total - order.paid))); setShares(1); setErr(""); setMsg(""); setTendered(""); setRef(""); } }, [order]);

  const split = (n: number) => { setShares(n); setAmount(String(Math.ceil((due / n) * 100) / 100)); };
  const amt = Number(amount) || 0;
  const given = Number(tendered) || 0;
  const change = method === "CASH" && given > amt ? given - amt : 0;

  const submit = () => {
    if (!order) return;
    setErr("");
    start(async () => {
      const r = await payOrder({ orderId: order.id, method, amount: amt, reference: method === "CARD" ? ref : null });
      if (!r.ok) return setErr(r.error);
      setPaid(order.total - r.due);
      setAmount(String(r.due)); setTendered(""); setRef("");
      setMsg(r.change > 0 ? `Change to return: ${fmt(r.change)}` : "");
      if (r.full) onDone?.();
    });
  };

  return (
    <Modal open={!!order} onClose={onClose} title={`${t("pos.pay")} · ${order?.code ?? ""}`}>
      {order && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-stone-100 p-3"><p className="text-xs text-muted">{t("common.total")}</p><p className="font-bold">{fmt(order.total)}</p></div>
            <div className="rounded-xl bg-emerald-50 p-3"><p className="text-xs text-muted">{t("pay.PAID")}</p><p className="font-bold text-ok">{fmt(paid)}</p></div>
            <div className="rounded-xl bg-brand-50 p-3"><p className="text-xs text-muted">Due</p><p className="font-bold text-brand">{fmt(due)}</p></div>
          </div>
          {due <= 0 ? (
            <div className="space-y-3 text-center">
              <p className="font-semibold text-ok">✓ {t("pay.PAID")}</p>
              <div className="flex justify-center gap-2">
                <Link target="_blank" href={`/receipt/${order.id}`} className="btn btn-primary"><Printer size={16} />{t("common.print")}</Link>
                <button className="btn btn-ghost" onClick={onClose}>{t("common.close")}</button>
              </div>
              {msg && <p className="text-sm font-semibold">{msg}</p>}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                {(["CASH", "CARD"] as const).map((m) => (
                  <button key={m} onClick={() => setMethod(m)} className={cx("flex items-center justify-center gap-2 rounded-xl border-2 py-3 font-semibold", method === m ? "border-brand bg-brand-50 text-brand" : "border-line")}>
                    {m === "CASH" ? <Banknote size={18} /> : <CreditCard size={18} />}{t(`pay.${m}`)}
                  </button>
                ))}
              </div>
              <div>
                <label className="label flex items-center gap-1"><Users size={12} /> Split bill</label>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => split(n)} className={cx("flex-1 rounded-lg border py-1.5 text-sm font-semibold", shares === n ? "border-charcoal bg-charcoal text-white" : "border-line")}>{n === 1 ? "Full" : `÷${n}`}</button>)}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Amount</label><input className="input" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
                {method === "CASH" ? (
                  <div><label className="label">Cash received</label><input className="input" type="number" min="0" step="0.01" value={tendered} onChange={(e) => setTendered(e.target.value)} placeholder={amount} /></div>
                ) : (
                  <div><label className="label">Terminal approval ref.</label><input className="input" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. 123456" /></div>
                )}
              </div>
              {change > 0 && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">Change: {fmt(change)}</p>}
              {method === "CARD" && <p className="text-xs text-muted">Charge the card on your payment terminal first, then enter its approval reference. RestoFlow only records the payment.</p>}
              {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-bad">{err}</p>}
              {msg && <p className="text-sm font-semibold text-ok">{msg}</p>}
              <button className="btn btn-primary w-full" disabled={pending || amt <= 0} onClick={submit}>Record {fmt(Math.min(amt, due))} {t(`pay.${method}`).toLowerCase()}</button>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
