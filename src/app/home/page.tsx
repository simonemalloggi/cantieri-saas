import { redirect } from "next/navigation";
import { homeFor, requireSession } from "@/lib/auth";

/** Smista l'utente all'area giusta in base al ruolo. */
export default async function HomeRedirect() {
  const s = await requireSession();
  redirect(homeFor(s.role));
}
