"use client";
import { useState } from "react";
import { money } from "@/lib/utils";

/** Single-series charts in the store's ink colour. Recessive grid, thin marks, hover tooltips. */
export function AreaChart({ data, height = 220, format = money }: { data: { label: string; value: number }[]; height?: number; format?: (n: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = height, P = { l: 56, r: 12, t: 12, b: 26 };
  const max = Math.max(1, ...data.map((d) => d.value)) * 1.1;
  const x = (i: number) => P.l + (i / Math.max(1, data.length - 1)) * (W - P.l - P.r);
  const y = (v: number) => H - P.b - (v / max) * (H - P.t - P.b);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(d.value)}`).join(" ");
  const area = `${line} L${x(data.length - 1)},${H - P.b} L${x(0)},${H - P.b} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const every = Math.ceil(data.length / 8);
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Revenue over time" onMouseLeave={() => setHover(null)}>
        <defs><linearGradient id="ag" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#111" stopOpacity=".14" /><stop offset="1" stopColor="#111" stopOpacity="0" /></linearGradient></defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="#eee" />
            <text x={P.l - 8} y={y(t) + 4} fontSize="10" textAnchor="end" fill="#8a8a8a">{t >= 1000 ? `${Math.round(t / 1000)}k` : Math.round(t)}</text>
          </g>
        ))}
        {data.map((d, i) => i % every === 0 && <text key={i} x={x(i)} y={H - 8} fontSize="10" textAnchor="middle" fill="#8a8a8a">{d.label}</text>)}
        <path d={area} fill="url(#ag)" />
        <path d={line} fill="none" stroke="#111" strokeWidth="2" strokeLinejoin="round" />
        {hover !== null && (
          <>
            <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} stroke="#bbb" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(data[hover].value)} r="5" fill="#111" stroke="#fff" strokeWidth="2" />
          </>
        )}
        {data.map((_, i) => (
          <rect key={i} x={x(i) - (W - P.l - P.r) / data.length / 2} y={0} width={(W - P.l - P.r) / data.length} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-0 rounded-lg bg-ink px-3 py-2 text-xs text-white shadow-lg" style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${hover > data.length / 2 ? "-105%" : "5%"})` }}>
          <p className="text-white/60">{data[hover].label}</p>
          <p className="font-semibold">{format(data[hover].value)}</p>
        </div>
      )}
    </div>
  );
}

export function BarList({ data, format = money }: { data: { label: string; value: number; sub?: string }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label} className="group" title={`${d.label}: ${format(d.value)}`}>
          <div className="mb-1 flex justify-between text-xs"><span className="font-medium">{d.label}</span><span className="text-muted">{format(d.value)}{d.sub && ` · ${d.sub}`}</span></div>
          <div className="h-2 rounded-full bg-sand"><div className="h-full rounded-full bg-ink transition-all duration-700 group-hover:bg-gold" style={{ width: `${(d.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export function Columns({ data, format = (n: number) => String(n) }: { data: { label: string; value: number }[]; format?: (n: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-44 items-end gap-[2px]">
      {data.map((d, i) => (
        <div key={d.label} className="relative flex h-full flex-1 flex-col justify-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
          {hover === i && <div className="absolute -top-2 left-1/2 z-10 -translate-x-1/2 -translate-y-full rounded-md bg-ink px-2 py-1 text-[10px] whitespace-nowrap text-white">{d.label}: {format(d.value)}</div>}
          <div className={`rounded-t-[4px] transition-colors ${hover === i ? "bg-gold" : "bg-ink"}`} style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 2 : 0 }} />
          <span className="mt-1.5 text-center text-[10px] text-muted">{d.label}</span>
        </div>
      ))}
    </div>
  );
}
