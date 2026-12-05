/** Dati del sito pubblico. I valori tra parentesi quadre vanno completati prima del lancio. */
export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");

export const COMPANY = {
  name: "Digital Point di Simone Malloggi",
  vat: "[da inserire]",
  address: "[indirizzo sede legale]",
  pec: "[indirizzo PEC]",
  email: "[email di contatto]",
  phone: "[telefono]",
};

export const DEMO = {
  email: "titolare@demo-cantieri.it",
  password: "Demo2026!",
  href: "/login?u=titolare%40demo-cantieri.it",
};

export const LEGAL_LAST_UPDATE = "05/12/2026";
