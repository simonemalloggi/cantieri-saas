import { z } from "zod";
import { apiGuard, jsonError } from "@/app/api/_lib/guard";
import { appUrl, getStripe, priceIdFor } from "@/lib/billing/stripe";

const bodySchema = z.object({ plan: z.enum(["starter", "pro", "business"]), interval: z.enum(["month", "year"]).default("month") });

/** Crea una sessione Stripe Checkout in abbonamento per l'azienda del titolare. */
export async function POST(request: Request) {
  const ctx = await apiGuard(["admin"]);
  if (ctx instanceof Response) return ctx;
  const { session, supabase } = ctx;

  const stripe = getStripe();
  if (!stripe) return jsonError("Pagamento online non ancora attivo", 503);
  const p = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!p.success) return jsonError("Piano non valido");
  const price = priceIdFor(p.data.plan, p.data.interval);
  if (!price) return jsonError("Prezzo non configurato per questo piano", 503);

  const company = session.company;
  if (company.stripe_subscription_id && company.plan !== "cancelled" && company.plan !== "trial") {
    return jsonError("Hai già un abbonamento attivo: cambia piano da \"Gestisci pagamento e fatture\"", 409);
  }
  let customerId = company.stripe_customer_id;
  try {
    if (!customerId) {
      const customer = await stripe.customers.create({
        name: company.name,
        email: session.email ?? undefined,
        preferred_locales: ["it"],
        metadata: { company_id: company.id },
      });
      customerId = customer.id;
      // il titolare può aggiornare la propria azienda (RLS companies_update)
      await supabase.from("companies").update({ stripe_customer_id: customerId }).eq("id", company.id);
    }

    const base = appUrl(request);
    const checkout = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: company.id,
      line_items: [{ price, quantity: 1 }],
      locale: "it",
      billing_address_collection: "required",
      tax_id_collection: { enabled: true },
      customer_update: { name: "auto", address: "auto" },
      allow_promotion_codes: true,
      metadata: { company_id: company.id, plan: p.data.plan },
      subscription_data: { metadata: { company_id: company.id, plan: p.data.plan } },
      success_url: `${base}/app/impostazioni/abbonamento?esito=ok`,
      cancel_url: `${base}/app/impostazioni/abbonamento?esito=annullato`,
    });
    if (!checkout.url) return jsonError("Sessione di pagamento non disponibile", 502);
    return Response.json({ url: checkout.url });
  } catch (e) {
    console.error("Stripe checkout", e);
    return jsonError("Impossibile avviare il pagamento. Riprova tra poco.", 502);
  }
}
