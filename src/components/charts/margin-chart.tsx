"use client";
import { useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { cx } from "@/components/ui";

export type MarginDatum = {
  name: string; code: string | null;
  forecast: number; budget: number; forecastPct: number | null; budgetPct: number | null;
};

const BRAND = "#E07A1F";
const INK = "#1f2a33";
const eur = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eurShort = (v: number) =>
  Math.abs(v) >= 1000 ? `${new Intl.NumberFormat("it-IT", { maximumFractionDigits: 0 }).format(v / 1000)}k €` : `${v} €`;
const pct = (v: number | null | undefined) => (v == null ? "–" : `${new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(v)}%`);

/** Margine previsto vs margine a budget per cantiere (barre orizzontali affiancate). */
export function MarginChart({ data }: { data: MarginDatum[] }) {
  const [mode, setMode] = useState<"eur" | "pct">("pct");
  const rows = data.map((d) => ({
    label: d.name.length > 28 ? d.name.slice(0, 27) + "…" : d.name,
    full: d.code ? `${d.code} · ${d.name}` : d.name,
    forecast: mode === "eur" ? d.forecast : d.forecastPct ?? 0,
    budget: mode === "eur" ? d.budget : d.budgetPct ?? 0,
    d,
  }));
  const height = Math.max(180, rows.length * 56 + 60);
  return (
    <div>
      <div className="mb-2 flex justify-end">
        <div className="inline-flex rounded-lg bg-ink-100 p-0.5 text-xs font-medium" role="group" aria-label="Unità">
          {(["pct", "eur"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)}
              className={cx("rounded-md px-2.5 py-1", mode === m ? "bg-white text-ink-900 shadow-sm" : "text-ink-500 hover:text-ink-800")}>
              {m === "pct" ? "%" : "€"}
            </button>
          ))}
        </div>
      </div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 4, left: 8 }} barGap={2} barCategoryGap="28%">
            <CartesianGrid horizontal={false} stroke="#eceef0" />
            <XAxis type="number" tickFormatter={(v: number) => (mode === "eur" ? eurShort(v) : `${v}%`)}
              tick={{ fontSize: 11, fill: "#5b6770" }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="label" width={170} tick={{ fontSize: 12, fill: "#333e47" }} axisLine={false} tickLine={false} />
            <ReferenceLine x={0} stroke="#87929c" />
            <Tooltip
              cursor={{ fill: "rgba(31,42,51,0.05)" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = (payload[0].payload as { full: string; d: MarginDatum }).d;
                const full = (payload[0].payload as { full: string }).full;
                const delta = d.forecast - d.budget;
                return (
                  <div className="tabular rounded-lg bg-white px-3 py-2 text-xs shadow-lg ring-1 ring-ink-200">
                    <p className="mb-1 font-semibold text-ink-900">{full}</p>
                    <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-sm" style={{ background: BRAND }} />Previsto: <b>{eur.format(d.forecast)}</b> ({pct(d.forecastPct)})</p>
                    <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-sm" style={{ background: INK }} />A budget: <b>{eur.format(d.budget)}</b> ({pct(d.budgetPct)})</p>
                    <p className={cx("mt-1 font-medium", delta < 0 ? "text-bad" : "text-ok")}>Differenza: {delta > 0 ? "+" : ""}{eur.format(delta)}</p>
                  </div>
                );
              }}
            />
            <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: "#333e47" }} />
            <Bar dataKey="budget" name="Margine a budget" fill={INK} radius={[0, 4, 4, 0]} maxBarSize={16} />
            <Bar dataKey="forecast" name="Margine previsto" fill={BRAND} radius={[0, 4, 4, 0]} maxBarSize={16} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
