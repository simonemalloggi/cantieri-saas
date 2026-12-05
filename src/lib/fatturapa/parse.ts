import { XMLParser, XMLValidator } from "fast-xml-parser";

/** Parser FatturaPA (fattura elettronica italiana, formato XML SdI). Funziona sia lato server sia nel browser. */

export type FatturaLine = {
  number: number | null;
  description: string;
  quantity: number | null;
  unit: string | null;
  unit_price: number | null;
  total: number | null;
  vat_rate: number | null;
};

export type FatturaDdt = { number: string; date: string | null; lines: number[] };

export type Fattura = {
  supplier: { name: string; vat: string | null; country: string | null; tax_code: string | null };
  customer: { name: string | null; vat: string | null };
  doc_type: string; // TD01 fattura, TD04 nota di credito, ...
  is_credit_note: boolean;
  number: string;
  date: string; // YYYY-MM-DD
  currency: string;
  taxable: number; // imponibile totale (somma DatiRiepilogo), negativo per note di credito
  vat: number;
  total: number | null; // ImportoTotaleDocumento se presente
  lines: FatturaLine[];
  ddt: FatturaDdt[];
  causale: string | null;
};

export class FatturaPAError extends Error {}

const ARRAY_TAGS = new Set(["FatturaElettronicaBody", "DettaglioLinee", "DatiRiepilogo", "DatiDDT", "RiferimentoNumeroLinea", "Causale", "Allegati", "DatiOrdineAcquisto"]);

const parser = new XMLParser({
  ignoreAttributes: true,
  removeNSPrefix: true,
  parseTagValue: false, // tutto stringa: i numeri documento come "0012" restano intatti
  trimValues: true,
  isArray: (name) => ARRAY_TAGS.has(name),
});

type Node = Record<string, unknown>;
const obj = (v: unknown): Node => (v && typeof v === "object" && !Array.isArray(v) ? (v as Node) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : v == null ? [] : [v]);
const text = (v: unknown): string | null => {
  if (v == null) return null;
  if (typeof v === "string" || typeof v === "number") return String(v).trim() || null;
  return null;
};
const num = (v: unknown): number | null => {
  const s = text(v);
  if (s == null) return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Riconosce un file firmato .p7m (busta CAdES) invece dell'XML in chiaro. */
export function looksLikeP7m(content: string | Uint8Array, fileName?: string) {
  if (fileName && /\.p7m$/i.test(fileName)) return true;
  if (typeof content === "string") return !content.trimStart().startsWith("<");
  return content[0] === 0x30; // DER SEQUENCE
}

export const P7M_HELP =
  "Il file .p7m è la fattura firmata digitalmente. Carica l'XML in chiaro: lo scarichi dal Cassetto fiscale (Fatture e Corrispettivi) o dal tuo software di fatturazione con \"Scarica file XML\", oppure lo estrai aprendo il .p7m con un lettore di firma (es. Dike, ArubaSign, FirmaOK).";

/** Analizza il contenuto XML. Un file può contenere più fatture (lotto): restituisce un elemento per corpo. */
export function parseFatturaPA(xml: string): Fattura[] {
  const clean = xml.replace(/^﻿/, "");
  if (looksLikeP7m(clean)) throw new FatturaPAError(P7M_HELP);
  const valid = XMLValidator.validate(clean);
  if (valid !== true) throw new FatturaPAError(`XML non valido (riga ${valid.err.line}): ${valid.err.msg}`);

  const doc = parser.parse(clean) as Node;
  const root = obj(doc.FatturaElettronica);
  if (!doc.FatturaElettronica) throw new FatturaPAError("Il file non è una fattura elettronica FatturaPA");

  const header = obj(root.FatturaElettronicaHeader);
  const cedente = obj(obj(header.CedentePrestatore).DatiAnagrafici);
  const idIva = obj(cedente.IdFiscaleIVA);
  const anag = obj(cedente.Anagrafica);
  const supplierName =
    text(anag.Denominazione) ?? ([text(anag.Nome), text(anag.Cognome)].filter(Boolean).join(" ") || "Fornitore senza nome");
  const supplier = {
    name: supplierName,
    vat: text(idIva.IdCodice),
    country: text(idIva.IdPaese),
    tax_code: text(cedente.CodiceFiscale),
  };
  const cess = obj(obj(header.CessionarioCommittente).DatiAnagrafici);
  const cessAnag = obj(cess.Anagrafica);
  const customer = {
    name: text(cessAnag.Denominazione) ?? ([text(cessAnag.Nome), text(cessAnag.Cognome)].filter(Boolean).join(" ") || null),
    vat: text(obj(cess.IdFiscaleIVA).IdCodice),
  };

  const bodies = arr(root.FatturaElettronicaBody).map(obj);
  if (bodies.length === 0) throw new FatturaPAError("Fattura senza corpo (FatturaElettronicaBody)");

  return bodies.map((body) => {
    const dg = obj(body.DatiGenerali);
    const dgd = obj(dg.DatiGeneraliDocumento);
    const docType = text(dgd.TipoDocumento) ?? "TD01";
    const isCredit = docType === "TD04" || docType === "TD08";
    const sign = isCredit ? -1 : 1;
    const number = text(dgd.Numero);
    const date = text(dgd.Data);
    if (!number || !date) throw new FatturaPAError("Numero o data della fattura mancanti");

    const dbs = obj(body.DatiBeniServizi);
    const lines: FatturaLine[] = arr(dbs.DettaglioLinee).map(obj).map((l) => ({
      number: num(l.NumeroLinea),
      description: text(l.Descrizione) ?? "",
      quantity: num(l.Quantita),
      unit: text(l.UnitaMisura),
      unit_price: num(l.PrezzoUnitario),
      total: num(l.PrezzoTotale),
      vat_rate: num(l.AliquotaIVA),
    }));
    const riepilogo = arr(dbs.DatiRiepilogo).map(obj);
    let taxable = riepilogo.reduce((s, r) => s + (num(r.ImponibileImporto) ?? 0), 0);
    if (riepilogo.length === 0) taxable = lines.reduce((s, l) => s + (l.total ?? 0), 0);
    const vat = riepilogo.reduce((s, r) => s + (num(r.Imposta) ?? 0), 0);

    const ddt: FatturaDdt[] = arr(dg.DatiDDT).map(obj).map((d) => ({
      number: text(d.NumeroDDT) ?? "",
      date: text(d.DataDDT),
      lines: arr(d.RiferimentoNumeroLinea).map(num).filter((n): n is number => n != null),
    })).filter((d) => d.number);

    const total = num(dgd.ImportoTotaleDocumento);
    return {
      supplier,
      customer,
      doc_type: docType,
      is_credit_note: isCredit,
      number,
      date: date.slice(0, 10),
      currency: text(dgd.Divisa) ?? "EUR",
      taxable: round2(sign * Math.abs(taxable)),
      vat: round2(sign * Math.abs(vat)),
      total: total == null ? null : round2(sign * Math.abs(total)),
      lines,
      ddt,
      causale: arr(dgd.Causale).map(text).filter(Boolean).join(" ") || null,
    };
  });
}

/** Normalizza un numero DDT per il confronto: "DDT-0012/A" ~ "12/A" ~ "ddt 12 a". */
export function normalizeDocNumber(s: string | null | undefined): string {
  if (!s) return "";
  const PREFIX = /^(D\.?D\.?T|DOC|NUM|NR|N)\.?[\s.:°º/-]*/;
  let t = s.toUpperCase().trim();
  for (let i = 0; i < 3; i++) {
    const m = t.match(PREFIX);
    if (!m) break;
    const rest = t.slice(m[0].length);
    if (/^\d/.test(rest) || /^(D\.?D\.?T|DOC|NUM|NR|N)\b/.test(rest)) t = rest;
    else break;
  }
  return t.replace(/[^A-Z0-9]/g, "").replace(/^0+(?=\d)/, "");
}

/** Normalizza una P.IVA (toglie prefisso paese e spazi). */
export function normalizeVat(s: string | null | undefined): string {
  return (s ?? "").toUpperCase().replace(/^IT/, "").replace(/[^A-Z0-9]/g, "");
}
