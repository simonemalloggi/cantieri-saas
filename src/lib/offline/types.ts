/**
 * Tipi condivisi dell'app di campo offline.
 * Tutto ciò che finisce in IndexedDB deve essere serializzabile (Blob compresi).
 */

/** Sessione minima passata dal layout server al client e salvata in cache. */
export type CampoSession = {
  userId: string;
  companyId: string;
  companyName: string;
  fullName: string;
  role: "admin" | "office" | "foreman" | "worker";
  employeeId: string | null;
  isOffice: boolean;
  isManager: boolean;
  defaults: { startTime: string; endTime: string; breakMinutes: number };
};

export type RefSite = {
  id: string;
  code: string | null;
  name: string;
  address: string | null;
  status: string;
  lat: number | null;
  lng: number | null;
};
export type RefPhase = { id: string; site_id: string; name: string; sort: number; progress_pct: number };
export type RefVehicle = { id: string; name: string; plate: string | null; kind: string };
export type RefMaterial = { id: string; name: string; unit: string; favorite: boolean };
export type RefEmployee = { id: string; full_name: string; job_title: string | null };
export type RefAssignment = {
  id: string;
  site_id: string;
  work_date: string;
  employee_id: string | null;
  vehicle_id: string | null;
  notes: string | null;
};

/** Dati di riferimento in cache: permettono di usare l'app aprendola senza rete. */
export type RefData = {
  savedAt: string;
  userId: string;
  today: string;
  sites: RefSite[];
  phases: RefPhase[];
  vehicles: RefVehicle[];
  materials: RefMaterial[];
  employees: RefEmployee[];
  assignments: RefAssignment[];
  /** Ultimo turno inserito dall'utente, per precompilare gli orari. */
  lastShift: { startTime: string; endTime: string; breakMinutes: number } | null;
  /** Cantieri per cui l'utente ha già un turno registrato oggi (giorno = `today`). */
  sentToday: string[];
};

// ---------------------------------------------------------------------------
// Outbox
// ---------------------------------------------------------------------------

export type ShiftPayload = {
  siteId: string;
  workDate: string;
  phaseId: string | null;
  startTime: string; // HH:MM
  endTime: string;
  breakMinutes: number;
  notes: string | null;
  /** L'operaio che registra (per gli usi mezzo). */
  operatorEmployeeId: string | null;
  timesheets: { clientUuid: string; employeeId: string }[];
  equipment: { clientUuid: string; vehicleId: string; hours: number }[];
  materials: { clientUuid: string; materialId: string; quantity: number; unit: string }[];
};

export type ExpenseKind = "ddt" | "fuel" | "receipt";
export type ExpensePayload = {
  clientUuid: string;
  kind: ExpenseKind;
  siteId: string | null;
  vehicleId: string | null;
  amount: number | null;
  description: string | null;
  docDate: string;
  photo: Blob;
};

export type PhotosPayload = {
  siteId: string;
  phaseId: string | null;
  caption: string | null;
  items: { clientUuid: string; blob: Blob; takenAt: string }[];
};

export type EventKind = "issue" | "delivery" | "weather" | "inspection" | "note";
export type EventPayload = {
  clientUuid: string;
  siteId: string;
  kind: EventKind;
  title: string;
  body: string | null;
  eventDate: string;
  photo: { clientUuid: string; blob: Blob } | null;
  /** Se valorizzato crea anche una variante "proposta" (lavoro extra). */
  variation: { clientUuid: string } | null;
};

export type ProgressPayload = { siteId: string; phases: { phaseId: string; pct: number }[] };

type OutboxBase = {
  /** Identificativo dell'elemento (uuid). */
  id: string;
  userId: string;
  companyId: string;
  createdAt: string;
  /** queued = da inviare; error = rifiutato dal server, serve un intervento. */
  status: "queued" | "error";
  /** Messaggio d'errore leggibile (rifiuto o ultimo problema di rete). */
  error: string | null;
  attempts: number;
  /** Passaggi già completati (per riprendere un invio interrotto a metà). */
  done: string[];
  /** Descrizione breve per l'utente, es. "Turno · Via Roma". */
  label: string;
};

export type OutboxItem =
  | (OutboxBase & { type: "shift"; payload: ShiftPayload })
  | (OutboxBase & { type: "expense"; payload: ExpensePayload })
  | (OutboxBase & { type: "photos"; payload: PhotosPayload })
  | (OutboxBase & { type: "event"; payload: EventPayload })
  | (OutboxBase & { type: "progress"; payload: ProgressPayload });

export type OutboxType = OutboxItem["type"];

/** Elemento da accodare: i campi tecnici li aggiunge `enqueue`. */
export type NewOutboxItem =
  | { type: "shift"; payload: ShiftPayload; label: string }
  | { type: "expense"; payload: ExpensePayload; label: string }
  | { type: "photos"; payload: PhotosPayload; label: string }
  | { type: "event"; payload: EventPayload; label: string }
  | { type: "progress"; payload: ProgressPayload; label: string };
