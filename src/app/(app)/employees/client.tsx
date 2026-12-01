"use client";
import { useState, useTransition } from "react";
import { Clock, Plus } from "lucide-react";
import { clock, saveUser } from "@/actions/people";
import { useT } from "@/components/i18n-client";
import { Badge, Modal, PageHeader, cx } from "@/components/ui";

type U = { id: string; name: string; email: string; role: string; phone: string | null; active: boolean };
const ROLES = ["OWNER", "MANAGER", "CASHIER", "KITCHEN", "WAITER"];
const hours = (a: string, b: string | null) => (b ? `${((new Date(b).getTime() - new Date(a).getTime()) / 3600000).toFixed(1)} h` : "…");

export function EmployeesClient({ users, attendance, logs, me, clockedIn }: { users: U[]; attendance: { id: string; name: string; in: string; out: string | null }[]; logs: { id: string; who: string; action: string; detail: string | null; at: string }[]; me: string; clockedIn: boolean }) {
  const { t } = useT();
  const [tab, setTab] = useState<"staff" | "attendance" | "logs">("staff");
  const [u, setU] = useState<(Partial<U> & { password?: string }) | null>(null);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok?: () => void) => start(async () => { const r = await fn(); if (!r.ok) setErr(r.error ?? "Error"); else { setErr(""); ok?.(); } });
  return (
    <>
      <PageHeader title={t("nav.employees")}>
        <button className={cx("btn", clockedIn ? "btn-dark" : "btn-ghost")} disabled={pending} onClick={() => run(() => clock())}><Clock size={16} />{clockedIn ? "Clock out" : "Clock in"}</button>
        <button className="btn btn-primary" onClick={() => { setErr(""); setU({ role: "CASHIER", active: true, name: "", email: "" }); }}><Plus size={16} />{t("common.add")}</button>
      </PageHeader>
      <div className="mb-4 flex gap-2">{(["staff", "attendance", "logs"] as const).map((x) => <button key={x} onClick={() => setTab(x)} className={cx("rounded-full px-4 py-1.5 text-sm font-semibold capitalize", tab === x ? "bg-charcoal text-white" : "bg-white ring-1 ring-line text-muted")}>{x === "logs" ? "Activity" : x}</button>)}</div>
      {err && !u && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-bad">{err}</p>}
      <div className="card overflow-x-auto">
        {tab === "staff" && (
          <table className="tbl"><thead><tr><th>{t("common.name")}</th><th>{t("common.email")}</th><th>Role</th><th>{t("common.status")}</th><th></th></tr></thead><tbody>
            {users.map((x) => <tr key={x.id}><td className="font-semibold">{x.name}{x.id === me && <span className="ms-1 text-xs text-muted">(you)</span>}</td><td className="text-muted">{x.email}</td><td><Badge>{x.role}</Badge></td><td><Badge tone={x.active ? "PAID" : "CANCELLED"}>{x.active ? "Active" : "Disabled"}</Badge></td><td className="text-end"><button className="btn btn-ghost px-2 py-1 text-xs" onClick={() => { setErr(""); setU({ ...x, password: "" }); }}>{t("common.edit")}</button></td></tr>)}
          </tbody></table>
        )}
        {tab === "attendance" && (
          <table className="tbl"><thead><tr><th>{t("common.name")}</th><th>In</th><th>Out</th><th>Duration</th></tr></thead><tbody>
            {attendance.map((a) => <tr key={a.id}><td className="font-semibold">{a.name}</td><td>{new Date(a.in).toLocaleString()}</td><td>{a.out ? new Date(a.out).toLocaleString() : <Badge tone="PREPARING">On shift</Badge>}</td><td>{hours(a.in, a.out)}</td></tr>)}
          </tbody></table>
        )}
        {tab === "logs" && (
          <table className="tbl"><thead><tr><th>{t("common.date")}</th><th>User</th><th>Action</th><th>Detail</th></tr></thead><tbody>
            {logs.map((l) => <tr key={l.id}><td className="text-muted">{new Date(l.at).toLocaleString()}</td><td className="font-semibold">{l.who}</td><td><code className="rounded bg-stone-100 px-1.5 py-0.5 text-xs">{l.action}</code></td><td className="text-muted">{l.detail}</td></tr>)}
          </tbody></table>
        )}
      </div>
      <Modal open={!!u} onClose={() => setU(null)} title={u?.id ? u.name ?? "" : t("common.add")}>
        {u && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">{t("common.name")}</label><input className="input" value={u.name ?? ""} onChange={(e) => setU({ ...u, name: e.target.value })} /></div>
              <div><label className="label">{t("common.phone")}</label><input className="input" value={u.phone ?? ""} onChange={(e) => setU({ ...u, phone: e.target.value })} /></div>
              <div className="col-span-2"><label className="label">{t("common.email")}</label><input className="input" type="email" value={u.email ?? ""} onChange={(e) => setU({ ...u, email: e.target.value })} /></div>
              <div><label className="label">Role</label><select className="input" value={u.role} onChange={(e) => setU({ ...u, role: e.target.value })}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select></div>
              <div><label className="label">{u.id ? "New password (optional)" : t("login.password")}</label><input className="input" type="password" autoComplete="new-password" value={u.password ?? ""} onChange={(e) => setU({ ...u, password: e.target.value })} /></div>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={u.active ?? true} onChange={(e) => setU({ ...u, active: e.target.checked })} />Active account</label>
            {err && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-bad">{err}</p>}
            <button className="btn btn-primary w-full" disabled={pending} onClick={() => run(() => saveUser({ ...u, active: u.active ?? true }), () => setU(null))}>{t("common.save")}</button>
          </div>
        )}
      </Modal>
    </>
  );
}
