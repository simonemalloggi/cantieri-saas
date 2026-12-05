"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Info, KeyRound, Plus, QrCode, Trash2, UserPlus, Users } from "lucide-react";
import { Alert, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Table, Td, Th, cx } from "@/components/ui";
import { fmtDate, fmtDateTime, fmtEur2, fmtHours } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/labels";
import { addCostRate, deleteCostRate, saveEmployee } from "@/app/app/personale/actions";
import { ActionForm } from "./action-form";
import { ConfirmAction } from "./confirm-action";
import { Modal } from "./modal";
import { AccessBadge, displayLogin } from "./access-badge";
import { callAdminUsers, randomPin, suggestUsername } from "./admin-users";

export type StaffRow = {
  id: string;
  full_name: string;
  job_title: string | null;
  phone: string | null;
  active: boolean;
  rates: { id: string; hourly_cost: number; valid_from: string }[];
  currentCost: number | null;
  account: { profileId: string; role: string; active: boolean; login: string | null; lastSignIn: string | null } | null;
  monthHours: { site: string; approved: number; pending: number }[];
};

type Ctx = { isAdmin: boolean; myProfileId: string; companyName: string; monthLabel: string; today: string };

export function StaffManager({ rows, openId, ...ctx }: Ctx & { rows: StaffRow[]; openId: string | null }) {
  const [selId, setSelId] = useState<string | null>(openId);
  const [creating, setCreating] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const sel = rows.find((r) => r.id === selId) ?? null;
  const visible = rows.filter((r) => showInactive || r.active);
  const inactive = rows.filter((r) => !r.active).length;
  const noCost = rows.filter((r) => r.active && r.currentCost == null).length;

  return (
    <>
      <PageHeader
        title="Personale"
        subtitle="Dipendenti, costi orari aziendali e accessi all'app di cantiere."
        actions={<Button onClick={() => setCreating(true)}><UserPlus className="h-4 w-4" /> Nuovo dipendente</Button>}
      />
      {noCost > 0 && (
        <div className="mb-4">
          <Alert tone="amber">{noCost} {noCost === 1 ? "dipendente attivo non ha" : "dipendenti attivi non hanno"} un costo orario: le loro ore non pesano sui costi dei cantieri.</Alert>
        </div>
      )}
      {rows.length === 0 ? (
        <EmptyState icon={<Users className="h-8 w-8" />} title="Nessun dipendente" text="Inserisci operai, autisti e capicantiere con il loro costo orario: servono per calcolare il costo della manodopera su ogni cantiere." action={<Button onClick={() => setCreating(true)}>Aggiungi il primo dipendente</Button>} />
      ) : (
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>Nome</Th><Th>Mansione</Th><Th>Accesso app</Th><Th className="text-right">Costo orario</Th><Th className="text-right">Ore {ctx.monthLabel.split(" ")[0]}</Th><Th>Stato</Th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const h = r.monthHours.reduce((a, b) => a + b.approved + b.pending, 0);
                return (
                  <tr key={r.id} className="cursor-pointer hover:bg-ink-50" onClick={() => setSelId(r.id)}>
                    <Td className="font-medium text-ink-900">{r.full_name}</Td>
                    <Td className="text-ink-600">{r.job_title ?? "–"}</Td>
                    <Td>
                      {r.account ? (
                        <span className="flex items-center gap-2">
                          <Badge tone={r.account.active ? "brand" : "neutral"}>{ROLE_LABEL[r.account.role] ?? r.account.role}</Badge>
                          <span className="truncate text-xs text-ink-500">{displayLogin(r.account.login)}</span>
                          {!r.account.active && <Badge tone="red">disattivato</Badge>}
                        </span>
                      ) : <span className="text-xs text-ink-400">nessun accesso</span>}
                    </Td>
                    <Td className="text-right">{r.currentCost != null ? fmtEur2(r.currentCost) : <Badge tone="amber">da inserire</Badge>}</Td>
                    <Td className="text-right">{h ? fmtHours(h) : "–"}</Td>
                    <Td>{r.active ? <Badge tone="green">Attivo</Badge> : <Badge>Non attivo</Badge>}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          {inactive > 0 && (
            <div className="px-4 py-3 text-sm">
              <button className="text-ink-500 underline hover:text-ink-900" onClick={() => setShowInactive(!showInactive)}>
                {showInactive ? "Nascondi" : "Mostra"} {inactive} non attivi
              </button>
            </div>
          )}
        </Card>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="Nuovo dipendente">
        <ActionForm action={saveEmployee} submitLabel="Aggiungi" onDone={(r) => { setCreating(false); if (r?.data?.id) setSelId(String(r.data.id)); }}>
          <Field label="Nome e cognome"><Input name="full_name" required autoFocus /></Field>
          <Field label="Mansione" hint="Es. operatore escavatore, autista, manovale"><Input name="job_title" /></Field>
          <Field label="Telefono"><Input name="phone" type="tel" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Costo orario aziendale €"><Input name="hourly_cost" type="number" step="0.01" min="0" /></Field>
            <Field label="Valido dal"><Input name="valid_from" type="date" defaultValue={ctx.today} /></Field>
          </div>
          <CostExplainer />
        </ActionForm>
      </Modal>

      {sel && (
        <Modal open side title={sel.full_name} subtitle={sel.job_title ?? undefined} onClose={() => setSelId(null)}>
          <EmployeePanel key={sel.id} r={sel} {...ctx} />
        </Modal>
      )}
    </>
  );
}

export function CostExplainer() {
  return (
    <p className="flex gap-2 rounded-lg bg-ink-50 px-3 py-2 text-xs text-ink-600">
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>
        <strong>Costo orario aziendale</strong> = retribuzione lorda + contributi + TFR + ratei (13ª, 14ª, ferie, permessi), diviso le ore effettivamente lavorate nell&apos;anno. Chiedilo al consulente del lavoro: di solito è tra 1,8 e 2 volte la paga oraria lorda.
      </span>
    </p>
  );
}

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="border-b border-ink-100 pb-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink-900">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function EmployeePanel({ r, isAdmin, myProfileId, companyName, monthLabel, today }: Ctx & { r: StaffRow }) {
  const [addRate, setAddRate] = useState(false);
  const totM = r.monthHours.reduce((a, b) => a + b.approved + b.pending, 0);
  return (
    <div className="space-y-5">
      <Section title="Dati">
        <ActionForm action={saveEmployee} submitLabel="Salva dati" showSuccess>
          <input type="hidden" name="id" value={r.id} />
          <Field label="Nome e cognome"><Input name="full_name" defaultValue={r.full_name} required /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Mansione"><Input name="job_title" defaultValue={r.job_title ?? ""} /></Field>
            <Field label="Telefono"><Input name="phone" type="tel" defaultValue={r.phone ?? ""} /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" name="active" defaultChecked={r.active} className="h-4 w-4 accent-brand-500" />
            Attivo (compare nel planning e nell&apos;app di cantiere)
          </label>
          <p className="text-xs text-ink-500">Per chi lascia l&apos;azienda togli la spunta: lo storico ore e costi resta intatto.</p>
        </ActionForm>
      </Section>

      <Section
        title="Costo orario"
        action={!addRate && <Button size="sm" variant="secondary" onClick={() => setAddRate(true)}><Plus className="h-4 w-4" /> Nuovo costo</Button>}
      >
        {addRate && (
          <Card className="mb-3 p-3">
            <ActionForm action={addCostRate} submitLabel="Registra" onDone={() => setAddRate(false)} footer={<Button type="button" variant="ghost" onClick={() => setAddRate(false)}>Annulla</Button>}>
              <input type="hidden" name="employee_id" value={r.id} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Costo orario €"><Input name="hourly_cost" type="number" step="0.01" min="0" required autoFocus /></Field>
                <Field label="Valido dal" hint="Le ore precedenti mantengono il costo vecchio"><Input name="valid_from" type="date" defaultValue={today} required /></Field>
              </div>
            </ActionForm>
          </Card>
        )}
        {r.rates.length ? (
          <ul className="divide-y divide-ink-100 rounded-lg ring-1 ring-ink-100">
            {r.rates.map((x) => {
              const isCurrent = r.currentCost != null && x.valid_from <= today && x === r.rates.find((y) => y.valid_from <= today);
              return (
                <li key={x.id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span>
                    <span className="font-semibold">{fmtEur2(x.hourly_cost)}/h</span>
                    <span className="text-ink-500"> dal {fmtDate(x.valid_from)}</span>
                    {isCurrent && <Badge tone="green" className="ml-2">in vigore</Badge>}
                    {x.valid_from > today && <Badge tone="blue" className="ml-2">futuro</Badge>}
                  </span>
                  <ConfirmAction action={() => deleteCostRate(x.id)} confirm="Eliminare questo costo? I costi dei cantieri verranno ricalcolati con il costo precedente." title="Elimina">
                    <Trash2 className="h-4 w-4 text-ink-400" />
                  </ConfirmAction>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-ink-500">Nessun costo inserito.</p>}
        <div className="mt-3"><CostExplainer /></div>
      </Section>

      <Section title={`Ore di ${monthLabel}`}>
        {r.monthHours.length ? (
          <table className="tabular w-full text-sm">
            <tbody>
              {r.monthHours.map((m) => (
                <tr key={m.site} className="border-b border-ink-100">
                  <td className="py-1.5">{m.site}</td>
                  <td className="py-1.5 text-right font-medium">{fmtHours(m.approved + m.pending)}</td>
                  <td className="w-28 py-1.5 text-right text-xs text-amber-700">{m.pending ? `${fmtHours(m.pending)} da validare` : ""}</td>
                </tr>
              ))}
              <tr><td className="py-1.5 font-semibold">Totale</td><td className="py-1.5 text-right font-semibold">{fmtHours(totM)}</td><td /></tr>
            </tbody>
          </table>
        ) : <p className="text-sm text-ink-500">Nessuna ora registrata questo mese.</p>}
      </Section>

      <AccountSection r={r} isAdmin={isAdmin} myProfileId={myProfileId} companyName={companyName} />
    </div>
  );
}

function AccountSection({ r, isAdmin, myProfileId, companyName }: { r: StaffRow; isAdmin: boolean; myProfileId: string; companyName: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const [mode, setMode] = useState<"username" | "email">("username");
  const [username, setUsername] = useState(suggestUsername(r.full_name));
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState(() => randomPin());
  const [role, setRole] = useState("worker");
  const [newPin, setNewPin] = useState("");
  const [badge, setBadge] = useState<{ login: string; role: string; pin?: string } | null>(null);
  const acc = r.account;
  const isMe = acc?.profileId === myProfileId;

  function run(fn: () => Promise<void>) {
    setErr(null);
    setOkMsg(null);
    start(async () => {
      try {
        await fn();
        router.refresh();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Operazione non riuscita.");
      }
    });
  }

  return (
    <Section title="Accesso all'app">
      {err && <div className="mb-3"><Alert tone="red">{err}</Alert></div>}
      {okMsg && <div className="mb-3"><Alert tone="green">{okMsg}</Alert></div>}
      {acc ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <BadgeCheck className="h-4 w-4 text-ok" />
            <span className="font-mono">{displayLogin(acc.login) ?? "–"}</span>
            <Badge tone="brand">{ROLE_LABEL[acc.role] ?? acc.role}</Badge>
            {!acc.active && <Badge tone="red">disattivato</Badge>}
            <span className="text-xs text-ink-500">Ultimo accesso: {acc.lastSignIn ? fmtDateTime(acc.lastSignIn) : "mai"}</span>
          </div>
          {acc.login && (
            <Button size="sm" variant="secondary" onClick={() => setBadge({ login: acc.login!, role: acc.role })}><QrCode className="h-4 w-4" /> Badge di accesso</Button>
          )}
          {isAdmin ? (
            <div className="space-y-3 rounded-lg bg-ink-50 p-3">
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Ruolo" className="flex-1">
                  <Select defaultValue={acc.role} disabled={isMe || pending} id={`role-${acc.profileId}`}>
                    {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </Select>
                </Field>
                <Button
                  size="md" variant="secondary" disabled={isMe || pending}
                  onClick={() => {
                    const v = (document.getElementById(`role-${acc.profileId}`) as HTMLSelectElement).value;
                    run(async () => { await callAdminUsers({ action: "set_role", user_id: acc.profileId, role: v }); setOkMsg("Ruolo aggiornato."); });
                  }}
                >Cambia ruolo</Button>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Nuovo PIN o password" hint="Almeno 6 caratteri" className="flex-1">
                  <Input value={newPin} onChange={(e) => setNewPin(e.target.value)} inputMode="numeric" autoComplete="off" />
                </Field>
                <Button variant="ghost" type="button" onClick={() => setNewPin(randomPin())}>Genera</Button>
                <Button
                  variant="secondary" disabled={pending || newPin.length < 6}
                  onClick={() => run(async () => { await callAdminUsers({ action: "set_password", user_id: acc.profileId, password: newPin }); setOkMsg(`PIN reimpostato: ${newPin}. Comunicalo a ${r.full_name}.`); setNewPin(""); })}
                ><KeyRound className="h-4 w-4" /> Reimposta PIN</Button>
              </div>
              {!isMe && (
                <Button
                  size="sm" variant={acc.active ? "ghost" : "secondary"} disabled={pending}
                  className={cx(acc.active && "text-bad")}
                  onClick={() => {
                    if (acc.active && !window.confirm(`Disattivare l'accesso di ${r.full_name}? Non potrà più entrare nell'app; i dati inseriti restano.`)) return;
                    run(async () => { await callAdminUsers({ action: "set_active", user_id: acc.profileId, active: !acc.active }); setOkMsg(acc.active ? "Accesso disattivato." : "Accesso riattivato."); });
                  }}
                >{acc.active ? "Disattiva accesso" : "Riattiva accesso"}</Button>
              )}
              {isMe && <p className="text-xs text-ink-500">Questo è il tuo account: non puoi cambiarti ruolo né disattivarti.</p>}
            </div>
          ) : <p className="text-xs text-ink-500">Ruoli, PIN e disattivazione li gestisce il titolare.</p>}
        </div>
      ) : isAdmin ? (
        <div className="space-y-3">
          <p className="text-sm text-ink-600">Crea l&apos;accesso per far usare a {r.full_name} l&apos;app di cantiere. Per gli operai senza email basta nome utente e PIN.</p>
          <div className="flex gap-2">
            {(["username", "email"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)} className={cx("rounded-lg px-3 py-1.5 text-sm font-medium ring-1", mode === m ? "bg-ink-900 text-white ring-ink-900" : "text-ink-700 ring-ink-200")}>
                {m === "username" ? "Nome utente + PIN" : "Email + password"}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {mode === "username" ? (
              <Field label="Nome utente" hint="Solo lettere minuscole, numeri e punto"><Input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} autoComplete="off" /></Field>
            ) : (
              <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" /></Field>
            )}
            <Field label={mode === "username" ? "PIN" : "Password provvisoria"} hint="Almeno 6 caratteri">
              <div className="flex gap-1">
                <Input value={pin} onChange={(e) => setPin(e.target.value)} autoComplete="off" />
                <Button type="button" variant="ghost" onClick={() => setPin(randomPin())}>Nuovo</Button>
              </div>
            </Field>
            <Field label="Ruolo">
              <Select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="worker">Operaio: inserisce le proprie ore e documenti</option>
                <option value="foreman">Capocantiere: gestisce la squadra in cantiere</option>
                <option value="office">Ufficio: valida, pianifica, vede i costi</option>
                <option value="admin">Titolare: tutto, compresi gli accessi</option>
              </Select>
            </Field>
          </div>
          <Button
            disabled={pending || pin.length < 6 || (mode === "username" ? username.length < 3 : !email.includes("@"))}
            onClick={() =>
              run(async () => {
                const res = await callAdminUsers({
                  action: "create", full_name: r.full_name, role, password: pin, employee_id: r.id,
                  ...(mode === "email" ? { email } : { username }),
                });
                if (res.login) setBadge({ login: res.login, role, pin });
                setOkMsg("Accesso creato.");
              })
            }
          >
            <UserPlus className="h-4 w-4" /> {pending ? "Creazione…" : "Crea accesso"}
          </Button>
        </div>
      ) : (
        <p className="text-sm text-ink-500">Nessun accesso. Solo il titolare può creare gli accessi all&apos;app.</p>
      )}

      {badge && (
        <Modal open printable title="Badge di accesso" subtitle="Stampalo e consegnalo: con il QR il telefono apre l'app con l'utente già compilato." onClose={() => setBadge(null)}>
          <AccessBadge name={r.full_name} login={badge.login} role={badge.role} companyName={companyName} pin={badge.pin} />
        </Modal>
      )}
    </Section>
  );
}
