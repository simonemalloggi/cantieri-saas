export const APP_NAME = "Cantiere Chiaro";
export const APP_TAGLINE = "Il gestionale dei cantieri che la squadra usa davvero";

export const ROLE_LABEL: Record<string, string> = {
  admin: "Titolare",
  office: "Ufficio",
  foreman: "Capocantiere",
  worker: "Operaio",
};

export const COST_CATEGORY_LABEL: Record<string, string> = {
  revenue: "Ricavo",
  labor: "Manodopera",
  equipment: "Mezzi",
  fuel: "Carburante",
  materials: "Materiali",
  rentals: "Noli",
  subcontract: "Subappalti",
  disposal: "Conferimenti",
  other: "Altro",
};
export const COST_CATEGORIES = ["labor", "equipment", "fuel", "materials", "rentals", "subcontract", "disposal", "other"] as const;

export const SITE_STATUS_LABEL: Record<string, string> = {
  planned: "Da iniziare",
  active: "In corso",
  suspended: "Sospeso",
  closed: "Chiuso",
};

export const ENTRY_STATUS_LABEL: Record<string, string> = {
  pending: "Da validare",
  approved: "Validato",
  rejected: "Respinto",
};

export const EXPENSE_KIND_LABEL: Record<string, string> = {
  ddt: "DDT",
  fuel: "Carburante",
  invoice: "Fattura",
  receipt: "Scontrino",
  other: "Altro",
};

export const EVENT_KIND_LABEL: Record<string, string> = {
  note: "Nota",
  issue: "Problema",
  delivery: "Consegna",
  weather: "Meteo",
  milestone: "Traguardo",
  inspection: "Sopralluogo",
  progress: "Avanzamento",
};

export const VARIATION_STATUS_LABEL: Record<string, string> = {
  proposed: "Proposta",
  approved: "Approvata",
  invoiced: "Fatturata",
  rejected: "Respinta",
};

export const VEHICLE_KIND_LABEL: Record<string, string> = {
  machine: "Macchina operatrice",
  truck: "Camion",
  van: "Furgone",
  car: "Auto",
  equipment: "Attrezzatura",
};
export const OWNERSHIP_LABEL: Record<string, string> = { owned: "Proprietà", rented: "Noleggio", leasing: "Leasing" };

export const TRAFFIC_LABEL: Record<string, string> = { green: "In linea", amber: "Attenzione", red: "Fuori controllo" };
