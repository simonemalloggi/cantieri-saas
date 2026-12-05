import clsx from "clsx";

type Row = {
  code: string; name: string; progress: number; time: number;
  budget: string; eac: string; margin: string; marginPct: string;
  cost: "green" | "amber" | "red"; schedule: "green" | "amber" | "red";
};

const rows: Row[] = [
  { code: "C-2026-014", name: "Urbanizzazione Le Fonti", progress: 62, time: 58, budget: "398.000 €", eac: "391.500 €", margin: "88.500 €", marginPct: "18,4%", cost: "green", schedule: "green" },
  { code: "C-2026-022", name: "Piazzale logistico", progress: 31, time: 25, budget: "322.000 €", eac: "334.900 €", margin: "55.100 €", marginPct: "14,1%", cost: "amber", schedule: "green" },
  { code: "C-2026-019", name: "Fognatura via Roma", progress: 64, time: 75, budget: "138.000 €", eac: "158.700 €", margin: "6.300 €", marginPct: "3,8%", cost: "red", schedule: "amber" },
];

const dot = { green: "bg-ok", amber: "bg-warn", red: "bg-bad" };
const word = { green: "In linea", amber: "Attenzione", red: "Fuori controllo" };

function Light({ s }: { s: Row["cost"] }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] font-medium text-ink-700">
      <span className={clsx("h-2.5 w-2.5 shrink-0 rounded-full", dot[s])} aria-hidden="true" />
      {word[s]}
    </span>
  );
}

/** Ricostruzione in HTML del cruscotto del titolare. Solo illustrativa. */
export function DashboardMockup({ className }: { className?: string }) {
  return (
    <figure className={clsx("relative", className)}>
      <div className="overflow-hidden rounded-2xl bg-white shadow-2xl shadow-ink-950/30 ring-1 ring-ink-900/10">
        {/* barra finestra */}
        <div className="flex items-center gap-2 border-b border-ink-100 bg-ink-50 px-4 py-2.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-ink-200" />
          <span className="h-2.5 w-2.5 rounded-full bg-ink-200" />
          <span className="h-2.5 w-2.5 rounded-full bg-ink-200" />
          <span className="ml-3 truncate text-[11px] text-ink-400">Cruscotto · Demo Movimento Terra srl</span>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">Martedì sera, ore 19:10</p>
              <p className="text-base font-bold text-ink-900 sm:text-lg">3 cantieri in corso</p>
            </div>
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
              4 registrazioni da validare
            </span>
          </div>

          <dl className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
            {[
              ["Lavori in corso", "1.035.000 €"],
              ["Margine previsto", "149.900 €"],
              ["Margine medio", "14,5%"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-ink-50 px-2.5 py-2 ring-1 ring-inset ring-ink-100 sm:px-3">
                <dt className="truncate text-[10px] font-medium uppercase tracking-wide text-ink-500 sm:text-[11px]">{k}</dt>
                <dd className="tabular mt-0.5 text-sm font-bold text-ink-900 sm:text-base">{v}</dd>
              </div>
            ))}
          </dl>

          <ul className="mt-4 divide-y divide-ink-100 rounded-lg ring-1 ring-ink-100">
            {rows.map((r) => (
              <li key={r.code} className={clsx("px-3 py-3", r.cost === "red" && "bg-red-50/50")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-medium text-ink-400">{r.code}</p>
                    <p className="truncate text-[13px] font-semibold text-ink-900">{r.name}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-medium text-ink-400">Margine previsto</p>
                    <p className={clsx("tabular text-[13px] font-bold", r.cost === "red" ? "text-bad" : "text-ink-900")}>
                      {r.margin} <span className="font-medium text-ink-500">· {r.marginPct}</span>
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5">
                  <div className="relative h-1.5 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
                    <div className={clsx("h-full rounded-full", dot[r.cost])} style={{ width: `${r.progress}%` }} />
                    <div className="absolute top-0 h-full w-0.5 bg-ink-900" style={{ left: `${r.time}%` }} />
                  </div>
                  <p className="tabular text-[11px] text-ink-500">{r.progress}% fatto</p>
                  <p className="tabular col-span-2 text-[11px] text-ink-500">
                    Costo a finire <span className="font-semibold text-ink-800">{r.eac}</span> su preventivo {r.budget}
                  </p>
                  <div className="col-span-2 flex flex-wrap gap-x-4 gap-y-1">
                    <span className="text-[11px] text-ink-500">Costi: <Light s={r.cost} /></span>
                    <span className="text-[11px] text-ink-500">Tempi: <Light s={r.schedule} /></span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figcaption className="sr-only">
        Esempio di cruscotto: tre cantieri con semafori su costi e tempi. La fognatura di via Roma è in rosso: costo previsto a finire di 158.700 euro contro un preventivo di 138.000 euro, margine previsto sceso al 3,8 per cento.
      </figcaption>
    </figure>
  );
}
