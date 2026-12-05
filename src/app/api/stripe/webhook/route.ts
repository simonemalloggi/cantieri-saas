import type Stripe from "stripe";
import { createAdminClient } from "@/lib/billing/admin";
import { getStripe, planFromPriceId } from "@/lib/billing/stripe";

/**
 * Webhook Stripe (percorso pubblico, autenticato dalla firma).
 * Aggiorna piano e riferimenti Stripe dell'azienda con il client service role.
 */
export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return new Response("Webhook non configurato", { status: 503 });

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Firma mancante", { status: 400 });
  const payload = await request.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(payload, signature, secret);
  } catch {
    return new Response("Firma non valida", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object;
        if (s.mode !== "subscription" || !s.subscription) break;
        const subId = typeof s.subscription === "string" ? s.subscription : s.subscription.id;
        const sub = await stripe.subscriptions.retrieve(subId);
        await applySubscription(sub, s.metadata?.company_id ?? s.client_reference_id ?? null);
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        await applySubscription(event.data.object, null);
        break;
      }
      default:
        break;
    }
  } catch (e) {
    console.error("Stripe webhook", event.type, e);
    return new Response("Errore di elaborazione", { status: 500 }); // Stripe riproverà
  }
  return Response.json({ received: true });
}

const ACTIVE = new Set(["active", "trialing", "past_due"]);

async function applySubscription(sub: Stripe.Subscription, companyHint: string | null) {
  const admin = createAdminClient();
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;

  // azienda: metadata della subscription, poi suggerimento dal checkout, poi customer collegato
  let companyId = sub.metadata?.company_id || companyHint;
  if (!companyId) {
    const { data } = await admin.from("companies").select("id").eq("stripe_customer_id", customerId).maybeSingle();
    companyId = data?.id ?? null;
  }
  if (!companyId) {
    console.warn("Webhook Stripe: azienda non trovata per", customerId);
    return;
  }

  const { data: company } = await admin.from("companies").select("id, stripe_subscription_id").eq("id", companyId).maybeSingle();
  if (!company) return;
  // un evento di una subscription vecchia non deve sovrascrivere quella attuale
  if (company.stripe_subscription_id && company.stripe_subscription_id !== sub.id && !ACTIVE.has(sub.status)) return;

  const priceId = sub.items.data[0]?.price?.id;
  const plan = planFromPriceId(priceId);
  let newPlan: string | undefined;
  if (sub.status === "canceled" || sub.status === "incomplete_expired" || sub.status === "unpaid") newPlan = "cancelled";
  else if (ACTIVE.has(sub.status) && plan) newPlan = plan;
  else if (ACTIVE.has(sub.status)) console.warn("Webhook Stripe: price non riconosciuto", priceId);

  const update: { stripe_customer_id: string; stripe_subscription_id: string; plan?: string } = {
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
  };
  if (newPlan) update.plan = newPlan;
  const { error } = await admin.from("companies").update(update).eq("id", companyId);
  if (error) throw error;
}
