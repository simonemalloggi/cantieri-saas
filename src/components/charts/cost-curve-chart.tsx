"use client";
import {
  CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

export type CurveDatum = { day: string; actual: number | null; planned: number };

const BRAND = "#E07A1F";
const INK = "#1f2a33";
const eur = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eurShort = (v: number) =>
  Math.abs(v) >= 1000 ? `${new Intl.NumberFormat("it-IT", { maximumFractionDigits: 0 }).format(v / 1000)}k` : String(v);
const dShort = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("it-IT", { day: "2-digit", month: "short" });
const dLong = (iso: string) => new Date(iso + "T12:00:00").toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" });

/** Costo cumulato effettivo vs costo previsto maturato secondo il programma. */
export function CostCurveChart({ data, today }: { data: CurveDatum[]; today: string }) {
  const showToday = data.some((d) => d.day === today) && data[data.length - 1]?.day !== today;
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="#eceef0" />
          <XAxis dataKey="day" tickFormatter={dShort} minTickGap={40} tick={{ fontSize: 11, fill: "#5b6770" }} axisLine={{ stroke: "#d7dbdf" }} tickLine={false} />
          <YAxis tickFormatter={eurShort} width={44} tick={{ fontSize: 11, fill: "#5b6770" }} axisLine={false} tickLine={false} />
          {showToday && <ReferenceLine x={today} stroke="#87929c" strokeDasharray="3 3" label={{ value: "Oggi", position: "insideTopRight", fontSize: 11, fill: "#5b6770" }} />}
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as CurveDatum;
              const delta = p.actual != null ? p.actual - p.planned : null;
              return (
                <div className="tabular rounded-lg bg-white px-3 py-2 text-xs shadow-lg ring-1 ring-ink-200">
                  <p className="mb-1 font-semibold text-ink-900">{dLong(String(label))}</p>
                  {p.actual != null && <p className="flex items-center gap-2"><span className="h-0.5 w-3" style={{ background: BRAND }} />Effettivo: <b>{eur.format(p.actual)}</b></p>}
                  <p className="flex items-center gap-2"><span className="h-0.5 w-3" style={{ background: INK }} />Previsto: <b>{eur.format(p.planned)}</b></p>
                  {delta != null && <p className={delta > 0 ? "mt-1 font-medium text-bad" : "mt-1 font-medium text-ok"}>{delta > 0 ? "Sopra" : "Sotto"} il programma di {eur.format(Math.abs(delta))}</p>}
                </div>
              );
            }}
          />
          <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: "#333e47" }} />
          <Line type="monotone" dataKey="planned" name="Costo previsto maturato" stroke={INK} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="actual" name="Costo effettivo cumulato" stroke={BRAND} strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
