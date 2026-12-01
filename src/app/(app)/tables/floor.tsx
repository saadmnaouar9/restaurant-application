"use client";
import { motion } from "framer-motion";
import { Users } from "lucide-react";

/**
 * Floor plan visualization only. Table data, statuses, selection and drag persistence live in client.tsx.
 * Everything is sized in container-query units (cqh) so the plan scales as one picture at any width.
 */
export type FloorTable = { id: string; number: number; seats: number; x: number; y: number; status: string };

// Stored table coordinates (x/y in %) are the table's *centre* inside the plan, kept inside these bounds.
export const X_MIN = 6, X_MAX = 92, Y_MIN = 10, Y_MAX = 88;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const centreX = (x: number) => clamp(x, X_MIN, X_MAX);
const centreY = (y: number) => clamp(y, Y_MIN, Y_MAX);

/* ---------- marble + dotted grid background ---------- */
const veins = (freq: string, seed: number, centre: number, width: number, opacity: number, rgb: string) => {
  const N = 48, vals = Array.from({ length: N }, (_, i) => Math.max(0, 1 - Math.abs(i / (N - 1) - centre) / width) * opacity);
  return `<filter id='f${seed}' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='5' seed='${seed}'/><feColorMatrix type='matrix' values='0 0 0 0 ${rgb}  0 0 0 0 ${rgb}  0 0 0 0 ${rgb}  1 0 0 0 0'/><feComponentTransfer><feFuncA type='table' tableValues='${vals.map((v) => v.toFixed(3)).join(" ")}'/></feComponentTransfer></filter><rect width='100%' height='100%' filter='url(#f${seed})'/>`;
};
const svgUrl = (inner: string) => `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='1400' height='800'>${inner}</svg>`)}")`;
const MARBLE = svgUrl(veins("0.0032 0.0075", 7, 0.47, 0.03, 0.2, "0.6") + veins("0.006 0.012", 23, 0.52, 0.025, 0.11, "0.65"));
const DOTS = "radial-gradient(circle, rgba(70,90,80,.32) 0.17cqh, transparent 0.24cqh)";

/* ---------- decorative plants & lights ---------- */
function Plant({ flip, className }: { flip?: boolean; className?: string }) {
  const leaves = [-70, -52, -36, -20, -6, 8, 22, 38, 54, 70, -28, 30];
  return (
    <svg viewBox="0 0 100 100" className={className} style={flip ? { transform: "scaleX(-1)" } : undefined} aria-hidden>
      <defs>
        <linearGradient id="lf" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#1f6b3a" /><stop offset="1" stopColor="#5fae5a" /></linearGradient>
        <linearGradient id="pot" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fbf8f2" /><stop offset="1" stopColor="#d9d3c6" /></linearGradient>
      </defs>
      {leaves.map((a, i) => (
        <path key={a} d="M0 0 C 7 -12, 8 -34, 0 -56 C -8 -34, -7 -12, 0 0Z" fill="url(#lf)" opacity={0.78 + (i % 3) * 0.08} stroke="#17502c" strokeWidth="0.5"
          transform={`translate(50 74) rotate(${a}) scale(${0.72 + (i % 2) * 0.22})`} />
      ))}
      <path d="M32 74 h36 l-5 22 h-26z" fill="url(#pot)" stroke="#c9c2b2" strokeWidth="0.8" />
    </svg>
  );
}
const Glow = ({ className }: { className: string }) => (
  <span aria-hidden className={`absolute rounded-full ${className}`} style={{ background: "radial-gradient(circle, #fff6cf 0%, #ffd98a 38%, rgba(255,200,110,0) 72%)", width: "4.2cqh", height: "4.2cqh" }} />
);
function Decor() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <Plant className="absolute -start-[1.5cqh] -top-[2cqh] w-[21cqh]" />
      <Plant flip className="absolute -end-[1.5cqh] -top-[2cqh] w-[21cqh]" />
      <Plant className="absolute -bottom-[3cqh] -start-[1cqh] w-[19cqh]" />
      <div className="absolute bottom-0 end-[2cqh] flex h-[7.5cqh] w-[24cqh] items-end justify-around rounded-t-md border border-[#d8d1c3] bg-linear-to-b from-[#faf7f0] to-[#e6dfd0] px-[1cqh] shadow-sm">
        {[0, 1, 2].map((i) => <Plant key={i} className="-mb-[1.5cqh] w-[11cqh]" flip={i === 1} />)}
      </div>
      <Glow className="start-[3.2cqh] top-[17cqh]" />
      <Glow className="end-[2.4cqh] top-[22cqh]" />
      <Glow className="bottom-[5cqh] start-[10cqh]" />
      <div className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_6cqh_rgba(255,255,255,.7),inset_0_-0.2cqh_0_rgba(255,255,255,.9)]" />
    </div>
  );
}

/* ---------- a single table ---------- */
const CHAIR_TINT = ["rgba(190,202,140,.92), rgba(112,134,80,.72)", "rgba(176,202,170,.92), rgba(96,134,104,.72)", "rgba(204,198,148,.92), rgba(138,130,84,.72)"];
const DOT: Record<string, string> = { AVAILABLE: "#19c24f", OCCUPIED: "#19c24f", RESERVED: "#f0a81b" };

function Chair({ style, tint }: { style: React.CSSProperties; tint: string }) {
  return <span aria-hidden className="absolute" style={{ background: `linear-gradient(165deg, ${tint})`, border: "1px solid rgba(255,255,255,.7)", boxShadow: "0 .7cqh 1.5cqh -.5cqh rgba(35,55,30,.4), inset 0 0 1cqh rgba(255,255,255,.45)", ...style }} />;
}

function TableShape({ t, index, selected, dragging, canManage, onSelect, onPointerDown }: {
  t: FloorTable; index: number; selected: boolean; dragging: boolean; canManage: boolean; onSelect: () => void; onPointerDown: (e: React.PointerEvent) => void;
}) {
  const rect = t.seats >= 6;
  const w = rect ? "27.2cqh" : "19cqh", h = rect ? "17.7cqh" : "19cqh";
  const radius = rect ? "3.4cqh" : "50%";
  const occ = t.status === "OCCUPIED", res = t.status === "RESERVED";
  const tint = CHAIR_TINT[index % 3];
  const base = selected ? 1.1 : 1;

  const body: React.CSSProperties = occ
    ? { background: "linear-gradient(150deg,#0f6b41 0%,#08492b 55%,#053621 100%)", border: ".5cqh solid rgba(214,246,228,.92)", boxShadow: "0 0 3.4cqh rgba(34,197,94,.5), 0 1.8cqh 3cqh -1.2cqh rgba(2,30,18,.75), inset 0 0 0 .3cqh rgba(255,255,255,.22), inset 0 1cqh 2cqh rgba(255,255,255,.1)" }
    : { background: "radial-gradient(120% 120% at 30% 18%, #ffffff 0%, #faf6ee 55%, #efe9dc 100%)", border: `.5cqh solid ${res ? "#dfa21d" : "#1d8f4e"}`, boxShadow: "0 1.5cqh 2.8cqh -1.1cqh rgba(7,42,32,.5), inset 0 0 0 .35cqh rgba(255,255,255,.95), inset 0 -1cqh 1.8cqh rgba(0,0,0,.045)" };

  return (
    <div
      onPointerDown={onPointerDown} onClick={onSelect}
      role="button" tabIndex={0} aria-label={`Table ${t.number}, ${t.seats} seats, ${t.status.toLowerCase()}`} aria-pressed={selected}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); } }}
      className="group absolute select-none outline-none"
      style={{
        left: `${centreX(t.x)}%`, top: `${centreY(t.y)}%`, width: w, height: h, transform: "translate(-50%, -50%)", touchAction: "none",
        zIndex: dragging ? 40 : selected ? 30 : 10, cursor: canManage ? (dragging ? "grabbing" : "grab") : "pointer",
        // glide to the saved position after a drop; follow the pointer instantly while dragging
        transition: dragging ? "none" : "left .45s cubic-bezier(.2,.8,.2,1), top .45s cubic-bezier(.2,.8,.2,1)",
      }}>
      <motion.div className="relative h-full w-full"
        initial={{ opacity: 0, scale: 0.8, y: 18 }}
        animate={{ opacity: 1, scale: dragging ? 1.08 : base, y: dragging ? -6 : 0 }}
        whileHover={{ scale: dragging ? 1.08 : base * 1.045 }} whileTap={{ scale: base * 1.02 }}
        transition={{ type: "spring", damping: 19, stiffness: 230, delay: dragging ? 0 : 0.04 * index }}>
        {selected && <motion.span layoutId="floor-selection" aria-hidden className="absolute" transition={{ type: "spring", damping: 24, stiffness: 260 }}
          style={{ inset: "-1.7cqh", borderRadius: rect ? "5cqh" : "50%", border: ".4cqh solid rgba(25,194,79,.55)", boxShadow: "0 0 3cqh rgba(25,194,79,.35)" }} />}

        {/* chairs sit behind the table */}
        <Chair tint={tint} style={{ left: "-3.4cqh", top: "50%", transform: "translateY(-50%)", width: "5.3cqh", height: "9.4cqh", borderRadius: "1.9cqh" }} />
        <Chair tint={tint} style={{ right: "-3.4cqh", top: "50%", transform: "translateY(-50%)", width: "5.3cqh", height: "9.4cqh", borderRadius: "1.9cqh" }} />
        {rect && <>
          <Chair tint={tint} style={{ top: "-2.2cqh", left: "50%", transform: "translateX(-50%)", width: "9cqh", height: "3.6cqh", borderRadius: "1.6cqh" }} />
          <Chair tint={tint} style={{ bottom: "-2.2cqh", left: "50%", transform: "translateX(-50%)", width: "9cqh", height: "3.6cqh", borderRadius: "1.6cqh" }} />
        </>}

        {/* hover halo */}
        <span aria-hidden className="absolute -inset-[1cqh] opacity-0 blur-[1.2cqh] transition-opacity duration-300 group-hover:opacity-100" style={{ borderRadius: radius, background: "rgba(25,194,79,.22)" }} />

        {/* table top */}
        <div className="absolute inset-0 grid place-items-center text-center transition-[filter] duration-300 group-hover:brightness-[1.03]" style={{ ...body, borderRadius: radius, color: occ ? "#fff" : "#12201a" }}>
          <div className="leading-none">
            <p className="font-extrabold tracking-tight" style={{ fontSize: "5cqh" }}>{t.number}</p>
            <p className="flex items-center justify-center font-semibold" style={{ marginTop: ".9cqh", gap: ".7cqh", fontSize: "2.5cqh", color: occ ? "rgba(255,255,255,.92)" : "#3b4a43" }}>
              <Users strokeWidth={2.3} style={{ width: "2.9cqh", height: "2.9cqh" }} />{t.seats}
            </p>
          </div>
        </div>

        {/* status indicator */}
        <span aria-hidden className="absolute rounded-full" style={{
          ...(rect ? { left: "calc(100% - 3cqh)", top: "3cqh" } : { left: "85.4%", top: "14.6%" }), width: "2.4cqh", height: "2.4cqh", transform: "translate(-50%, -50%)",
          background: `radial-gradient(circle at 35% 30%, #fff 0%, ${DOT[t.status] ?? DOT.AVAILABLE} 45%)`, border: ".3cqh solid #fff", boxShadow: `0 0 1.6cqh ${DOT[t.status] ?? DOT.AVAILABLE}`,
        }} />
      </motion.div>
    </div>
  );
}

export function FloorPlan({ tables, pos, sel, dragId, canManage, planRef, onSelect, onPointerDown }: {
  tables: FloorTable[]; pos: Record<string, { x: number; y: number }>; sel: string | null; dragId: string | null; canManage: boolean;
  planRef: React.RefObject<HTMLDivElement | null>; onSelect: (id: string) => void; onPointerDown: (id: string) => (e: React.PointerEvent) => void;
}) {
  return (
    <div ref={planRef} className="relative aspect-[2.06/1] w-full overflow-hidden rounded-[1.9rem] border border-white/80 shadow-[0_30px_60px_-30px_rgba(7,42,32,.35),0_2px_6px_rgba(7,42,32,.06)]"
      style={{
        containerType: "size",
        backgroundColor: "#faf7f2",
        backgroundImage: `${DOTS}, ${MARBLE}, linear-gradient(135deg, #fffdfa 0%, #f6f1ea 45%, #fcfaf6 100%)`,
        backgroundSize: "4.9cqh 4.9cqh, cover, cover", backgroundPosition: "2.4cqh 2.4cqh, center, center",
      }}>
      <Decor />
      {tables.map((x, i) => {
        const p = pos[x.id] ?? { x: x.x, y: x.y };
        return <TableShape key={x.id} t={{ ...x, x: p.x, y: p.y }} index={i} selected={sel === x.id} dragging={dragId === x.id} canManage={canManage} onSelect={() => onSelect(x.id)} onPointerDown={onPointerDown(x.id)} />;
      })}
    </div>
  );
}
