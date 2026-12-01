"use client";
import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarPlus, Plus, Trash2 } from "lucide-react";
import { createReservation, deleteTable, freeTable, moveTable, saveTable, updateReservation } from "@/actions/tables";
import { transferTable } from "@/actions/orders";
import { useT } from "@/components/i18n-client";
import { DateTimePicker } from "@/components/date-time-picker";
import { Modal, PageHeader, StatusBadge } from "@/components/ui";
import { FloorPlan, X_MAX, X_MIN, Y_MAX, Y_MIN } from "./floor";

type T = { id: string; number: number; seats: number; zone: string; x: number; y: number; status: string; orders: { id: string; code: string; total: number; status: string }[] };
type Rv = { id: string; table: number; tableId: string; name: string; phone: string | null; guests: number; at: string };

export function TablesClient({ tables, reservations, canManage }: { tables: T[]; reservations: Rv[]; canManage: boolean }) {
  const { t, fmt } = useT();
  const [sel, setSel] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [resv, setResv] = useState<{ tableId: string; name: string; phone: string; guests: number; at: string; notes: string } | null>(null);
  const [err, setErr] = useState("");
  const [pos, setPos] = useState<Record<string, { x: number; y: number }>>({});
  const [, start] = useTransition();
  const plan = useRef<HTMLDivElement>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const justDragged = useRef(false);
  const [nt, setNt] = useState({ number: tables.length + 1, seats: 4, zone: "Salle" });
  const table = tables.find((x) => x.id === sel);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, ok?: () => void) => start(async () => { const r = await fn(); if (!r.ok) setErr(r.error ?? "Error"); else { setErr(""); ok?.(); } });

  const drag = (id: string) => (e: React.PointerEvent) => {
    if (!canManage || !plan.current) return;
    const box = plan.current.getBoundingClientRect();
    const t0 = tables.find((x) => x.id === id)!;
    const sx = e.clientX, sy = e.clientY, ox = pos[id]?.x ?? t0.x, oy = pos[id]?.y ?? t0.y;
    let moved = false, last = { x: ox, y: oy };
    const mv = (ev: PointerEvent) => {
      const dx = ((ev.clientX - sx) / box.width) * 100, dy = ((ev.clientY - sy) / box.height) * 100;
      if (!moved && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 5) { moved = true; setDragId(id); }
      if (!moved) return;
      last = { x: Math.min(X_MAX, Math.max(X_MIN, ox + dx)), y: Math.min(Y_MAX, Math.max(Y_MIN, oy + dy)) };
      setPos((p) => ({ ...p, [id]: last }));
    };
    const up = () => {
      window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); setDragId(null);
      if (moved) { justDragged.current = true; setTimeout(() => (justDragged.current = false), 0); run(() => moveTable(id, last.x, last.y)); }
    };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };

  const counts = { AVAILABLE: 0, OCCUPIED: 0, RESERVED: 0 } as Record<string, number>;
  tables.forEach((x) => counts[x.status]++);

  return (
    <>
      <PageHeader title={t("nav.tables")} sub={canManage ? "Drag tables to arrange your floor plan" : undefined}>
        <button className="btn btn-ghost" onClick={() => setResv({ tableId: tables[0]?.id ?? "", name: "", phone: "", guests: 2, at: "", notes: "" })}><CalendarPlus size={16} />Reservation</button>
        {canManage && <button className="btn btn-primary" onClick={() => setAdding(true)}><Plus size={16} />{t("common.add")}</button>}
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2.5">
        {([["AVAILABLE", "available", "bg-[#dff5e8]", "#19c24f"], ["OCCUPIED", "occupied", "bg-[#e5ebe7]", "#0a3d26"], ["RESERVED", "reserved", "bg-[#fbf0dc]", "#f0a81b"]] as const).map(([s, label, bg, dot]) => (
          <span key={s} className={`inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium text-ink/80 ${bg}`}><span className="h-3 w-3 rounded-full" style={{ background: dot, boxShadow: `0 0 0 3px ${dot}22` }} />{counts[s]} {label}</span>
        ))}
      </div>
      {err && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-bad">{err}</p>}
      <div className="space-y-4">
        <div>
          <FloorPlan tables={tables} pos={pos} sel={sel} dragId={dragId} canManage={canManage} planRef={plan}
            onSelect={(id) => { if (!justDragged.current) setSel(id); }} onPointerDown={drag} />
        </div>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <section className="card p-5">
            {table ? (
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between"><h3 className="font-display text-xl font-semibold">Table {table.number}</h3><StatusBadge status={table.status} prefix="tbl" /></div>
                <p className="text-muted">{table.zone} · {table.seats} seats</p>
                {table.orders.map((o) => (
                  <div key={o.id} className="rounded-xl border border-line p-3">
                    <div className="flex justify-between"><Link href={`/orders/${o.id}`} className="font-semibold hover:text-brand">{o.code}</Link><b>{fmt(o.total)}</b></div>
                    <select className="input mt-2" defaultValue="" onChange={(e) => e.target.value && run(() => transferTable(o.id, e.target.value))}>
                      <option value="">Transfer to…</option>
                      {tables.filter((x) => x.id !== table.id && x.status === "AVAILABLE").map((x) => <option key={x.id} value={x.id}>Table {x.number}</option>)}
                    </select>
                  </div>
                ))}
                {!table.orders.length && table.status === "OCCUPIED" && <button className="btn btn-ghost w-full" onClick={() => run(() => freeTable(table.id))}>Mark as free</button>}
                {table.status === "AVAILABLE" && <Link href="/pos" className="btn btn-primary w-full">{t("nav.pos")}</Link>}
                {canManage && <button className="btn btn-danger w-full" onClick={() => confirm("Delete table?") && run(() => deleteTable(table.id), () => setSel(null))}><Trash2 size={14} />{t("common.delete")}</button>}
              </div>
            ) : <p className="py-6 text-center text-sm text-muted">Select a table</p>}
          </section>
          <section className="card p-5">
            <h3 className="mb-3 font-semibold">Upcoming reservations</h3>
            {reservations.length === 0 && <p className="text-sm text-muted">—</p>}
            <ul className="space-y-3 text-sm">
              {reservations.map((r) => (
                <li key={r.id} className="rounded-xl bg-stone-50 p-3">
                  <div className="flex justify-between"><b>{r.name}</b><span className="text-muted">T{r.table} · {r.guests}p</span></div>
                  <p className="text-xs text-muted">{new Date(r.at).toLocaleString()}{r.phone ? ` · ${r.phone}` : ""}</p>
                  <div className="mt-2 flex gap-1.5">
                    <button className="btn btn-ghost px-2 py-1 text-xs" onClick={() => run(() => updateReservation(r.id, "SEATED"))}>Seat</button>
                    <button className="btn btn-ghost px-2 py-1 text-xs" onClick={() => run(() => updateReservation(r.id, "NO_SHOW"))}>No-show</button>
                    <button className="btn btn-danger px-2 py-1 text-xs" onClick={() => run(() => updateReservation(r.id, "CANCELLED"))}>{t("common.cancel")}</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="New table">
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div><label className="label">N°</label><input className="input" type="number" value={nt.number} onChange={(e) => setNt({ ...nt, number: Number(e.target.value) })} /></div>
            <div><label className="label">Seats</label><input className="input" type="number" value={nt.seats} onChange={(e) => setNt({ ...nt, seats: Number(e.target.value) })} /></div>
            <div><label className="label">Zone</label><input className="input" value={nt.zone} onChange={(e) => setNt({ ...nt, zone: e.target.value })} /></div>
          </div>
          <button className="btn btn-primary w-full" onClick={() => run(() => saveTable(nt), () => { setAdding(false); setNt({ ...nt, number: nt.number + 1 }); })}>{t("common.save")}</button>
        </div>
      </Modal>

      <Modal open={!!resv} onClose={() => setResv(null)} title="New reservation">
        {resv && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Table</label><select className="input" value={resv.tableId} onChange={(e) => setResv({ ...resv, tableId: e.target.value })}>{tables.map((x) => <option key={x.id} value={x.id}>T{x.number} ({x.seats})</option>)}</select></div>
              <div><label className="label">Guests</label><input className="input" type="number" min="1" value={resv.guests} onChange={(e) => setResv({ ...resv, guests: Number(e.target.value) })} /></div>
              <div><label className="label">{t("common.name")}</label><input className="input" value={resv.name} onChange={(e) => setResv({ ...resv, name: e.target.value })} /></div>
              <div><label className="label">{t("common.phone")}</label><input className="input" value={resv.phone} onChange={(e) => setResv({ ...resv, phone: e.target.value })} /></div>
            </div>
            <div><label className="label">Date & time</label><DateTimePicker mode="datetime" min="today" value={resv.at} onChange={(v) => setResv({ ...resv, at: v })} /></div>
            {err && <p className="text-sm text-bad">{err}</p>}
            <button className="btn btn-primary w-full" onClick={() => run(() => createReservation({ ...resv, at: resv.at ? new Date(resv.at).toISOString() : "" }), () => setResv(null))}>{t("common.save")}</button>
          </div>
        )}
      </Modal>
    </>
  );
}
