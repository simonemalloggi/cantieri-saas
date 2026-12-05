import clsx from "clsx";
import { Camera, Check, Clock, Package, Truck, WifiOff } from "lucide-react";

const items = [
  { icon: Clock, label: "Turno", value: "7:30 / 17:00 · 8 h", done: true },
  { icon: Truck, label: "Mezzi", value: "Escavatore 14 t · 6 h", done: true },
  { icon: Package, label: "Materiali", value: "Stabilizzato · 18 m³", done: true },
  { icon: Camera, label: "Foto DDT", value: "1 documento letto", done: false },
];

/** Ricostruzione in HTML della schermata "fine giornata" dell'app operaio. Solo illustrativa. */
export function PhoneMockup({ className }: { className?: string }) {
  return (
    <figure className={clsx("mx-auto w-[280px] sm:w-[300px]", className)}>
      <div className="rounded-[2.6rem] bg-ink-950 p-2.5 shadow-2xl shadow-ink-950/40 ring-1 ring-white/10">
        <div className="relative overflow-hidden rounded-[2.1rem] bg-ink-50">
          <div className="flex items-center justify-between bg-ink-900 px-6 pb-3 pt-3 text-[11px] text-ink-300" aria-hidden="true">
            <span className="tabular">17:42</span>
            <span className="mx-auto h-5 w-20 rounded-full bg-ink-950" />
            <span className="inline-flex items-center gap-1">
              <WifiOff className="h-3 w-3" /> No rete
            </span>
          </div>
          <div className="bg-ink-900 px-5 pb-5 text-white">
            <p className="text-[11px] font-medium uppercase tracking-wider text-brand-300">Fine giornata</p>
            <p className="mt-0.5 text-lg font-bold leading-tight">Fognatura via Roma</p>
            <p className="text-xs text-ink-300">Martedì 3 dicembre</p>
          </div>
          <ul className="space-y-2 px-3.5 py-4">
            {items.map(({ icon: Icon, label, value, done }) => (
              <li key={label} className="flex min-h-[52px] items-center gap-3 rounded-xl bg-white px-3 py-2.5 ring-1 ring-ink-200/70">
                <span className={clsx("grid h-9 w-9 shrink-0 place-items-center rounded-lg", done ? "bg-ink-900 text-white" : "bg-brand-50 text-brand-600")}>
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-medium text-ink-500">{label}</span>
                  <span className="block truncate text-sm font-semibold text-ink-900">{value}</span>
                </span>
                {done && <Check className="h-4 w-4 shrink-0 text-ok" aria-label="fatto" />}
              </li>
            ))}
          </ul>
          <div className="px-3.5 pb-5">
            <div className="flex h-14 items-center justify-center rounded-xl bg-brand-500 text-base font-bold text-white">Invia giornata</div>
            <p className="mt-2.5 text-center text-[11px] leading-snug text-ink-500">
              Senza campo? Si salva sul telefono e parte da solo appena torna la rete.
            </p>
          </div>
        </div>
      </div>
      <figcaption className="sr-only">
        Esempio di app per l&apos;operaio: turno, mezzi, materiali e foto del DDT da inviare a fine giornata, anche senza rete.
      </figcaption>
    </figure>
  );
}
