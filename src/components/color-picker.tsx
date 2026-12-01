"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Pipette } from "lucide-react";
import { cx } from "./ui";

/** Custom color picker (replaces the browser-native one). Value format: "#RRGGBB". */
type HSV = { h: number; s: number; v: number }; // h 0-360, s/v 0-1

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
function hexToRgb(hex: string) { const m = hex.replace("#", "").match(/^([0-9a-f]{6})$/i); if (!m) return null; const n = parseInt(m[1], 16); return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }; }
const rgbToHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
function rgbToHsv(r: number, g: number, b: number): HSV {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}
function hsvToRgb({ h, s, v }: HSV) {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}
const hsvToHex = (hsv: HSV) => { const { r, g, b } = hsvToRgb(hsv); return rgbToHex(r, g, b); };
const hexToHsv = (hex: string): HSV | null => { const c = hexToRgb(hex); return c ? rgbToHsv(c.r, c.g, c.b) : null; };

const PRESETS = ["#12a06d", "#0b3a2b", "#0d9488", "#0284c7", "#4f46e5", "#7c3aed", "#e11d48", "#ea580c", "#d97706", "#334155"];

export function ColorPicker({ value, onChange, className }: { value: string; onChange: (hex: string) => void; className?: string }) {
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState<HSV>(() => hexToHsv(value) ?? { h: 160, s: 0.9, v: 0.63 });
  const [text, setText] = useState(value.toUpperCase());
  const [pos, setPos] = useState({ left: 0, top: 0 });
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const hue = useRef<HTMLDivElement>(null);
  const W = 296, H = 430;
  const hex = hsvToHex(hsv);

  // follow external value changes (e.g. a preset typed elsewhere) without fighting the drag
  useEffect(() => { if (value.toLowerCase() !== hex.toLowerCase()) { const n = hexToHsv(value); if (n) { setHsv(n); setText(value.toUpperCase()); } } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [value]);

  const commit = (n: HSV) => { setHsv(n); const h2 = hsvToHex(n); setText(h2.toUpperCase()); onChange(h2); };
  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect(); if (!r) return;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - W - 8));
    const below = r.bottom + 8, top = below + H > window.innerHeight - 8 && r.top - H - 8 > 8 ? r.top - H - 8 : below;
    setPos({ left, top });
  }, []);
  useLayoutEffect(() => { if (open) place(); }, [open, place]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { const n = e.target as Node; if (!pop.current?.contains(n) && !btn.current?.contains(n)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    document.addEventListener("mousedown", down); document.addEventListener("keydown", key, true); window.addEventListener("resize", place); window.addEventListener("scroll", place, true);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key, true); window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, place]);

  // pointer dragging for the SV square and the hue bar
  const drag = (el: React.RefObject<HTMLDivElement | null>, apply: (x: number, y: number) => void) => (e: React.PointerEvent) => {
    const box = el.current; if (!box) return;
    box.setPointerCapture(e.pointerId);
    const move = (ev: { clientX: number; clientY: number }) => { const r = box.getBoundingClientRect(); apply(clamp((ev.clientX - r.left) / r.width), clamp((ev.clientY - r.top) / r.height)); };
    move(e);
    const onMove = (ev: PointerEvent) => move(ev);
    const up = () => { box.removeEventListener("pointermove", onMove); box.removeEventListener("pointerup", up); };
    box.addEventListener("pointermove", onMove); box.addEventListener("pointerup", up);
  };

  const typeHex = (v: string) => {
    const t = ("#" + v.replace(/[^0-9a-f]/gi, "").slice(0, 6)).toUpperCase();
    setText(t);
    const n = hexToHsv(t);
    if (n && t.length === 7) { setHsv(n); onChange(t.toLowerCase()); }
  };
  const eyedrop = async () => {
    try { const r = await new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper().open(); const n = hexToHsv(r.sRGBHex); if (n) commit(n); } catch { /* cancelled */ }
  };
  const hasEyeDropper = typeof window !== "undefined" && "EyeDropper" in window;
  const pure = `hsl(${hsv.h}, 100%, 50%)`;

  return (
    <>
      <button ref={btn} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}
        className={cx("input flex w-auto min-w-44 items-center gap-3 text-start", open && "!border-brand ring-4 ring-brand/15", className)}>
        <span className="h-7 w-7 shrink-0 rounded-full ring-2 ring-white" style={{ background: value, boxShadow: `0 0 0 1px rgba(0,0,0,.12), 0 6px 14px -6px ${value}` }} />
        <span className="flex-1 font-mono text-sm font-semibold tracking-wide">{value.toUpperCase()}</span>
        <ChevronDown size={15} className={cx("text-muted transition-transform", open && "rotate-180")} />
      </button>

      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {open && (
            <motion.div ref={pop} role="dialog" aria-label="Pick a color" initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} transition={{ duration: 0.16 }}
              style={{ position: "fixed", left: pos.left, top: pos.top, width: W }}
              className="z-[70] overflow-hidden rounded-3xl border border-line bg-white p-4 shadow-[0_30px_70px_-20px_rgba(7,42,32,.45),0_2px_8px_rgba(7,42,32,.08)]">
              {/* saturation / brightness */}
              <div ref={area} onPointerDown={drag(area, (x, y) => commit({ ...hsv, s: x, v: 1 - y }))} role="slider" aria-label="Saturation and brightness" aria-valuetext={hex} tabIndex={0}
                onKeyDown={(e) => { const st = e.shiftKey ? 0.1 : 0.02; const k = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] }[e.key]; if (k) { e.preventDefault(); commit({ ...hsv, s: clamp(hsv.s + k[0]), v: clamp(hsv.v + k[1]) }); } }}
                className="relative h-44 w-full cursor-crosshair touch-none overflow-hidden rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-brand/25"
                style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${pure})` }}>
                <span className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgba(0,0,0,.25),0_4px_10px_rgba(0,0,0,.35)]" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }} />
              </div>

              {/* hue + preview */}
              <div className="mt-4 flex items-center gap-3">
                {hasEyeDropper && <button type="button" onClick={eyedrop} title="Pick from screen" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line text-muted transition-colors hover:border-brand hover:text-brand-600"><Pipette size={17} /></button>}
                <span className="h-10 w-10 shrink-0 rounded-full ring-2 ring-white" style={{ background: hex, boxShadow: `0 0 0 1px rgba(0,0,0,.12), 0 8px 18px -8px ${hex}` }} />
                <div ref={hue} onPointerDown={drag(hue, (x) => commit({ ...hsv, h: x * 360 }))} role="slider" aria-label="Hue" aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(hsv.h)} tabIndex={0}
                  onKeyDown={(e) => { const st = e.shiftKey ? 20 : 4; if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); commit({ ...hsv, h: (hsv.h + (e.key === "ArrowRight" ? st : -st) + 360) % 360 }); } }}
                  className="relative h-3.5 flex-1 cursor-pointer touch-none rounded-full outline-none focus-visible:ring-4 focus-visible:ring-brand/25"
                  style={{ background: "linear-gradient(to right,#f00 0%,#ff0 17%,#0f0 33%,#0ff 50%,#00f 67%,#f0f 83%,#f00 100%)" }}>
                  <span className="pointer-events-none absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgba(0,0,0,.2),0_4px_10px_rgba(0,0,0,.3)]" style={{ left: `${(hsv.h / 360) * 100}%`, background: pure }} />
                </div>
              </div>

              {/* hex */}
              <div className="mt-4 flex items-center gap-2">
                <label htmlFor="hex-input" className="text-[11px] font-bold tracking-wide text-muted uppercase">Hex</label>
                <input id="hex-input" value={text} onChange={(e) => typeHex(e.target.value)} onBlur={() => setText(hex.toUpperCase())} spellCheck={false} maxLength={7}
                  className="h-10 flex-1 rounded-xl border border-line bg-paper px-3 font-mono text-sm font-semibold tracking-wider uppercase outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/15" />
              </div>

              {/* presets */}
              <div className="mt-4 border-t border-line pt-4">
                <p className="mb-2.5 text-[11px] font-bold tracking-wide text-muted uppercase">Brand palette</p>
                <div className="grid grid-cols-5 gap-2.5">
                  {PRESETS.map((c) => {
                    const on = c.toLowerCase() === hex.toLowerCase();
                    return (
                      <button key={c} type="button" onClick={() => commit(hexToHsv(c)!)} title={c} aria-label={c} aria-pressed={on}
                        className={cx("grid h-10 place-items-center rounded-xl transition-transform hover:scale-110", on && "ring-2 ring-offset-2")}
                        style={{ background: c, ...(on ? { ["--tw-ring-color" as string]: c } : {}) }}>
                        {on && <Check size={16} strokeWidth={3} className="text-white drop-shadow" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>, document.body)}
    </>
  );
}
