import { PLANS } from "@/lib/plans";

export const PLAN_LABEL: Record<string, string> = {
  trial: "Prova gratuita",
  cancelled: "Disdetto",
  ...Object.fromEntries(PLANS.map((p) => [p.id, p.name])),
};
