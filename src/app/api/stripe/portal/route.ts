import { apiGuard, jsonError } from "@/app/api/_lib/guard";
import { appUrl, getStripe } from "@/lib/billing/stripe";

/** Portale clienti Stripe: metodo di pagamento, fatture, disdetta. Solo titolare. */
export async function POST(request: Request) {
  const ctx = await apiGuard(["admin"]);
  if (ctx instanceof Response) return ctx;
  const stripe = getStripe();
  if (!stripe) return jsonError("Pagamento online non ancora attivo", 503);
  const customer = ctx.session.company.stripe_customer_id;
  if (!customer) return jsonError("Nessun abbonamento attivo: scegli prima un piano");
  try {
    const portal = await stripe.billingPortal.sessions.create({
      customer,
      locale: "it",
      return_url: `${appUrl(request)}/app/impostazioni/abbonamento`,
    });
    return Response.json({ url: portal.url });
  } catch (e) {
    console.error("Stripe portal", e);
    return jsonError("Portale pagamenti non disponibile. Riprova tra poco.", 502);
  }
}
