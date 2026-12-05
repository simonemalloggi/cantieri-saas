/** Dati anagrafici del cantiere (condivisi tra form client e Server Actions). */
export type SiteDraft = {
  name: string; code: string; client_id: string; new_client_name: string; address: string;
  start_date: string; planned_end_date: string; foreman_id: string; status: string; description: string;
};
export type Option = { id: string; name: string };

/** Valore speciale della select clienti per la creazione rapida. */
export const NEW_CLIENT = "__new__";

/** Legge i campi del cantiere da un FormData. */
export function readSiteDraft(fd: FormData): SiteDraft {
  const g = (k: string) => String(fd.get(k) ?? "").trim();
  return {
    name: g("name"), code: g("code"), client_id: g("client_id"), new_client_name: g("new_client_name"),
    address: g("address"), start_date: g("start_date"), planned_end_date: g("planned_end_date"),
    foreman_id: g("foreman_id"), status: g("status") || "active", description: g("description"),
  };
}
