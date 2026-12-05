import type { NextRequest } from "next/server";
import { apiGuard, jsonError, OFFICE_ROLES } from "@/app/api/_lib/guard";
import { csvDate, csvResponse, toCsv } from "../../_lib/csv";
import { costsBySite, hoursDaily, hoursMonthly, parseFilters, vehiclesReport, wasteReport } from "../../_lib/data";
import { COST_CATEGORY_LABEL, ENTRY_STATUS_LABEL } from "@/lib/labels";

/** Export CSV per Excel. Solo ufficio/direzione. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const ctx = await apiGuard(OFFICE_ROLES);
  if (ctx instanceof Response) return ctx;
  const { supabase } = ctx;
  const { kind } = await params;
  const f = parseFilters(request.nextUrl.searchParams);
  const suffix = `${f.from}_${f.to}`;

  try {
    switch (kind) {
      case "ore-giornaliere": {
        const rows = await hoursDaily(supabase, f);
        return csvResponse(
          `ore-dipendenti_${suffix}.csv`,
          toCsv(
            ["Dipendente", "Data", "Cantiere", "Inizio", "Fine", "Pausa (min)", "Ore", "Stato"],
            rows.map((r) => [r.employee, csvDate(r.date), r.site, r.start, r.end, r.breakMin, r.hours, ENTRY_STATUS_LABEL[r.status] ?? r.status]),
          ),
        );
      }
      case "ore-mensili": {
        const rows = hoursMonthly(await hoursDaily(supabase, f));
        return csvResponse(
          `riepilogo-ore_${suffix}.csv`,
          toCsv(
            ["Dipendente", "Mese", "Giorni lavorati", "Ore totali", "Ore ordinarie (max 8/giorno)", "Ore straordinarie", "Ore sabato/domenica", "di cui da validare"],
            rows.map((r) => [r.employee, r.month.split("-").reverse().join("/"), r.days, r.hours, r.ordinary, r.overtime, r.weekend, r.pending]),
          ),
        );
      }
      case "costi": {
        const rows = await costsBySite(supabase, f);
        return csvResponse(
          `costi-cantieri_${suffix}.csv`,
          toCsv(["Cantiere", "Categoria", "Importo (EUR)"], rows.map((r) => [r.site, COST_CATEGORY_LABEL[r.category] ?? r.category, r.amount])),
        );
      }
      case "mezzi": {
        const rows = await vehiclesReport(supabase, f);
        return csvResponse(
          `mezzi-carburante_${suffix}.csv`,
          toCsv(
            ["Mezzo", "Targa", "Ore lavoro", "Litri carburante", "Costo carburante (EUR)", "Litri/ora"],
            rows.map((r) => [r.vehicle, r.plate, r.hours, r.liters, r.fuelCost, r.litersPerHour]),
          ),
        );
      }
      case "conferimenti": {
        const rows = await wasteReport(supabase, f);
        return csvResponse(
          `conferimenti_${suffix}.csv`,
          toCsv(
            ["Data", "Cantiere", "Codice CER", "Descrizione", "Quantità (t)", "Viaggi", "Destinazione", "N. FIR", "Costo (EUR)"],
            rows.map((r) => [csvDate(r.date), r.site, r.cer, r.description, r.tons, r.trips, r.destination, r.fir, r.cost]),
          ),
        );
      }
      default:
        return jsonError("Export non disponibile", 404);
    }
  } catch (e) {
    console.error("Export CSV", kind, e);
    return jsonError("Export non riuscito", 500);
  }
}
