/** Piani di abbonamento. Prezzi IVA esclusa. I price ID Stripe arrivano dalle variabili d'ambiente. */
export type PlanId = "starter" | "pro" | "business";

export const PLANS: {
  id: PlanId; name: string; monthly: number; yearly: number; users: string; sites: string;
  features: string[]; highlight?: boolean; envPrice: string;
}[] = [
  {
    id: "starter", name: "Starter", monthly: 49, yearly: 490, users: "fino a 10 utenti", sites: "fino a 5 cantieri attivi",
    envPrice: "STRIPE_PRICE_STARTER",
    features: ["App di cantiere per operai (offline)", "Ore, mezzi, materiali, foto", "Cruscotto costi per cantiere", "Validazione dall'ufficio", "Export ore per il consulente"],
  },
  {
    id: "pro", name: "Pro", monthly: 119, yearly: 1190, users: "fino a 30 utenti", sites: "cantieri illimitati", highlight: true,
    envPrice: "STRIPE_PRICE_PRO",
    features: ["Tutto di Starter", "Budget per fasi e indicatori dinamici", "Lettura automatica DDT e scontrini", "Import fatture elettroniche", "SAL e relazione finale in PDF", "Planning risorse e scadenzario"],
  },
  {
    id: "business", name: "Business", monthly: 249, yearly: 2490, users: "utenti illimitati", sites: "cantieri illimitati",
    envPrice: "STRIPE_PRICE_BUSINESS",
    features: ["Tutto di Pro", "Configurazione iniziale assistita", "Formazione in sede", "Supporto prioritario", "Più imprese o sedi"],
  },
];

export const TRIAL_DAYS = 30;
