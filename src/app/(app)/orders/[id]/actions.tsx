"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Ban, BellRing, Banknote, CheckCheck, Flame, Loader2, Printer } from "lucide-react";
import { changeStatus } from "@/actions/orders";
import { PaymentModal, type PayState } from "@/components/payment-modal";
import { useT } from "@/components/i18n-client";

const NEXT: Record<string, string[]> = { PENDING: ["PREPARING", "READY", "CANCELLED"], PREPARING: ["READY", "CANCELLED"], READY: ["COMPLETED", "CANCELLED"], COMPLETED: [], CANCELLED: [] };
const ICON = { PREPARING: Flame, READY: BellRing, COMPLETED: CheckCheck, CANCELLED: Ban } as const;

export function OrderActions({ id, code, status, total, paid }: { id: string; code: string; status: string; total: number; paid: number }) {
  const { t, fmt } = useT();
  const router = useRouter();
  const [pay, setPay] = useState<PayState | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const go = (s: string) => start(async () => { setErr(""); const r = await changeStatus(id, s); if (!r.ok) setErr(r.error); else router.refresh(); });
  const due = Math.max(0, total - paid);
  const forward = NEXT[status].filter((s) => s !== "CANCELLED");

  return (
    <section className="card p-5">
      <h3 className="mb-3 font-bold">Actions</h3>
      <div className="space-y-2">
        {status !== "CANCELLED" && due > 0.001 && (
          <button className="btn btn-primary h-12 w-full !rounded-2xl text-[0.95rem]" onClick={() => setPay({ id, code, total, paid })}><Banknote size={18} />{t("pos.pay")} · {fmt(due)}</button>
        )}
        {forward.map((s, i) => {
          const Icon = ICON[s as keyof typeof ICON];
          return (
            <button key={s} disabled={pending} onClick={() => go(s)} className={`btn h-11 w-full !justify-start !rounded-2xl ${i === 0 ? "btn-dark" : "btn-ghost"}`}>
              {pending ? <Loader2 size={16} className="animate-spin" /> : <Icon size={16} />}{t(`status.${s}`)}<ArrowRight size={15} className="ms-auto opacity-60 rtl:rotate-180" />
            </button>
          );
        })}
        <Link target="_blank" href={`/receipt/${id}`} className="btn btn-ghost h-11 w-full !justify-start !rounded-2xl"><Printer size={16} />{t("common.print")}</Link>
        {NEXT[status].includes("CANCELLED") && (
          <button disabled={pending} onClick={() => confirm(`${t("status.CANCELLED")} ${code}?`) && go("CANCELLED")} className="btn btn-danger h-11 w-full !justify-start !rounded-2xl"><Ban size={16} />{t("status.CANCELLED")}</button>
        )}
      </div>
      {err && <p className="mt-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-bad ring-1 ring-red-100">{err}</p>}
      <PaymentModal order={pay} onClose={() => { setPay(null); router.refresh(); }} />
    </section>
  );
}
