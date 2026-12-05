import type { Metadata } from "next";
import { Mail, Phone } from "lucide-react";
import { APP_NAME } from "@/lib/labels";
import { Container, CtaButtons, DemoBox } from "@/components/marketing/blocks";
import { COMPANY } from "@/components/marketing/site";

export const metadata: Metadata = {
  title: "Contatti",
  description: `Parla con chi ha costruito ${APP_NAME}: domande, demo guidata, avvio della tua impresa.`,
  alternates: { canonical: "/contatti" },
};

export default function ContattiPage() {
  return (
    <section aria-labelledby="contatti-title" className="bg-ink-50">
      <Container className="grid gap-12 py-16 sm:py-24 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">Contatti</p>
          <h1 id="contatti-title" className="mt-3 text-4xl font-extrabold tracking-tight text-balance text-ink-900 sm:text-5xl">
            Parliamone. Risponde una persona, non un centralino.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-600">
            Vuoi una demo guidata di 15 minuti sui tuoi cantieri, hai una domanda sui prezzi o vuoi sapere se fa per la tua impresa? Scrivici o chiamaci: ti richiamiamo entro un giorno lavorativo.
          </p>
          <ul className="mt-10 space-y-4">
            <li className="flex items-center gap-4">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-ink-900 text-brand-400">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm text-ink-500">Email</span>
                <span className="text-lg font-semibold text-ink-900">{COMPANY.email}</span>
              </span>
            </li>
            <li className="flex items-center gap-4">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-ink-900 text-brand-400">
                <Phone className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm text-ink-500">Telefono, lun-ven 9-18</span>
                <span className="text-lg font-semibold text-ink-900">{COMPANY.phone}</span>
              </span>
            </li>
          </ul>
          <p className="mt-10 text-sm text-ink-500">
            {COMPANY.name}, P.IVA {COMPANY.vat}, {COMPANY.address}. PEC {COMPANY.pec}.
          </p>
        </div>
        <div className="self-start rounded-2xl bg-white p-7 ring-1 ring-ink-200">
          <h2 className="text-xl font-bold text-ink-900">Preferisci provare da solo?</h2>
          <p className="mt-2 text-ink-600">La demo ha già cantieri, squadra e registrazioni di esempio. Entra come titolare e guarda il cruscotto.</p>
          <DemoBox className="mt-5" />
          <CtaButtons className="mt-6 [&>a]:w-full sm:[&>a]:w-auto lg:flex-col lg:[&>a]:w-full" />
        </div>
      </Container>
    </section>
  );
}
