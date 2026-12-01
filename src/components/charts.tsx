"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useT } from "./i18n-client";

const COLORS = ["#12a06d", "#0b3a2b", "#7cc9a6", "#c9a227", "#3f7f68", "#a8b8b0"];

export function RevenueChart({ data }: { data: { label: string; revenue: number }[] }) {
  const { fmt } = useT();
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#12a06d" stopOpacity={0.35} /><stop offset="100%" stopColor="#12a06d" stopOpacity={0} /></linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#e3eae6" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#6a7b73" }} />
        <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 11, fill: "#6a7b73" }} tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)} />
        <Tooltip formatter={(v) => fmt(Number(v))} contentStyle={{ borderRadius: 12, border: "1px solid #e3eae6" }} />
        <Area type="monotone" dataKey="revenue" stroke="#12a06d" strokeWidth={2.5} fill="url(#rev)" isAnimationActive />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function BarsChart({ data, x, y, fmtY = true }: { data: Record<string, string | number>[]; x: string; y: string; fmtY?: boolean }) {
  const { fmt } = useT();
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} stroke="#e3eae6" />
        <XAxis dataKey={x} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#6a7b73" }} />
        <YAxis tickLine={false} axisLine={false} width={48} tick={{ fontSize: 11, fill: "#6a7b73" }} />
        <Tooltip formatter={(v) => (fmtY ? fmt(Number(v)) : v)} contentStyle={{ borderRadius: 12, border: "1px solid #e3eae6" }} cursor={{ fill: "#f4f7f5" }} />
        <Bar dataKey={y} fill="#12a06d" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Donut({ data: raw }: { data: { name: string; value: number }[] }) {
  const data = [...raw].sort((a, b) => b.value - a.value);
  return (
    <div className="flex items-center gap-4">
      <div className="h-40 w-40 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" innerRadius={46} outerRadius={70} paddingAngle={3} strokeWidth={0}>
              {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e3eae6" }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
            <span className="flex-1 truncate">{d.name}</span><b>{d.value}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
