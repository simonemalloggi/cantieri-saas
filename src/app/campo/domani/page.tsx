"use client";
import { useMemo } from "react";
import { MapPin, Navigation, Truck, Users } from "lucide-react";
import { useCampo } from "@/components/campo/campo-context";
import { RefGate } from "@/components/campo/pickers";
import { Notice, ScreenHeader, Section } from "@/components/campo/ui";
import { fmtLongDate } from "@/lib/offline/time";
import { addDaysISO, fmtDateTime } from "@/lib/format";
import type { RefSite } from "@/lib/offline/types";

export default function DomaniPage() {
  return (
    <RefGate>
      <Domani />
    </RefGate>
  );
}

function mapsUrl(s: RefSite) {
  const q = s.lat != null && s.lng != null ? `${s.lat},${s.lng}` : (s.address ?? s.name);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/** Dove vado domani: dal planning (assegnazioni di domani). */
function Domani() {
  const { ref, session, online } = useCampo();
  const r = ref!;
  const tomorrow = addDaysISO(r.today, 1);

  const plan = useMemo(() => {
    const tom = r.assignments.filter((a) => a.work_date === tomorrow);
    // L'operaio vede i propri cantieri; chi non è collegato a un dipendente (es. ufficio) vede tutto il planning.
    const siteIds = session.employeeId
      ? Array.from(new Set(tom.filter((a) => a.employee_id === session.employeeId).map((a) => a.site_id)))
      : Array.from(new Set(tom.map((a) => a.site_id)));
    return siteIds.map((sid) => {
      const rows = tom.filter((a) => a.site_id === sid);
      const people = Array.from(new Set(rows.map((a) => a.employee_id).filter((x): x is string => !!x && x !== session.employeeId)))
        .map((id) => r.employees.find((e) => e.id === id)?.full_name)
        .filter((x): x is string => !!x);
      const vehicles = Array.from(new Set(rows.map((a) => a.vehicle_id).filter((x): x is string => !!x)))
        .map((id) => r.vehicles.find((v) => v.id === id))
        .filter((v): v is NonNullable<typeof v> => !!v);
      const notes = Array.from(
        new Set(rows.filter((a) => a.notes && (!session.employeeId || a.employee_id === session.employeeId || !a.employee_id)).map((a) => a.notes as string)),
      );
      return { site: r.sites.find((s) => s.id === sid), people, vehicles, notes };
    });
  }, [r, tomorrow, session.employeeId]);

  return (
    <div className="pb-10">
      <ScreenHeader title="Dove vado domani" subtitle={<span className="capitalize">{fmtLongDate(tomorrow)}</span>} />
      {!online && (
        <div className="px-4">
          <p className="text-base text-ink-600">Senza rete: planning aggiornato al {fmtDateTime(r.savedAt)}.</p>
        </div>
      )}
      {!plan.length && (
        <Section>
          <Notice>Nessuna assegnazione per domani. Se non sai dove andare, chiedi all&apos;ufficio o al capocantiere.</Notice>
        </Section>
      )}
      {plan.map(({ site, people, vehicles, notes }, i) => (
        <Section key={site?.id ?? i}>
          <div className="rounded-2xl bg-white p-5 ring-2 ring-ink-200">
            <p className="text-2xl font-extrabold leading-tight">{site?.name ?? "Cantiere"}</p>
            {site?.address && (
              <p className="mt-1 flex items-start gap-1.5 text-lg text-ink-700">
                <MapPin className="mt-1 size-5 shrink-0" /> {site.address}
              </p>
            )}
            {site && (
              <a
                href={mapsUrl(site)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-ink-900 text-lg font-bold text-white active:bg-ink-700"
              >
                <Navigation className="size-6" /> Apri in Google Maps
              </a>
            )}
            <div className="mt-4 flex flex-col gap-3 text-lg">
              <div className="flex items-start gap-2">
                <Users className="mt-1 size-5 shrink-0 text-ink-600" />
                <span>{people.length ? people.join(", ") : session.employeeId ? "Nessun collega assegnato" : "Nessuno assegnato"}</span>
              </div>
              <div className="flex items-start gap-2">
                <Truck className="mt-1 size-5 shrink-0 text-ink-600" />
                <span>{vehicles.length ? vehicles.map((v) => (v.plate ? `${v.name} (${v.plate})` : v.name)).join(", ") : "Nessun mezzo"}</span>
              </div>
              {notes.map((n) => (
                <p key={n} className="rounded-xl bg-amber-50 p-3 text-base font-semibold text-amber-950">
                  {n}
                </p>
              ))}
            </div>
          </div>
        </Section>
      ))}
    </div>
  );
}
