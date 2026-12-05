import "server-only";
import Stripe from "stripe";
import { PLANS, type PlanId } from "@/lib/plans";

export type Interval = "month" | "year";

let _stripe: Stripe | null = null;
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  if (!_stripe) _stripe = new Stripe(key, { appInfo: { name: "Cantiere Chiaro" } });
  return _stripe;
}

/**
 * Price ID per piano e periodicità. Variabili: STRIPE_PRICE_PRO (mensile) e STRIPE_PRICE_PRO_YEARLY (annuale),
 * idem per STARTER e BUSINESS.
 */
export function priceIdFor(plan: PlanId, interval: Interval): string | null {
  const p = PLANS.find((x) => x.id === plan);
  if (!p) return null;
  return (interval === "year" ? process.env[`${p.envPrice}_YEARLY`] : process.env[p.envPrice]) || null;
}

/** Piano a partire dal price ID (usato dal webhook). */
export function planFromPriceId(priceId: string | null | undefined): PlanId | null {
  if (!priceId) return null;
  for (const p of PLANS) {
    if (process.env[p.envPrice] === priceId || process.env[`${p.envPrice}_YEARLY`] === priceId) return p.id;
  }
  return null;
}

/** Il pagamento online è attivo se ci sono la chiave segreta e almeno un prezzo. */
export function billingEnabled() {
  return Boolean(process.env.STRIPE_SECRET_KEY && PLANS.some((p) => process.env[p.envPrice] || process.env[`${p.envPrice}_YEARLY`]));
}

export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "info@cantierechiaro.it";

export function appUrl(request: Request) {
  return process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || new URL(request.url).origin;
}
