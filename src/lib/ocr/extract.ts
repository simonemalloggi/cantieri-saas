import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { ocrResultSchema, type OcrResult } from "./schema";

export const OCR_MODEL = "claude-haiku-5-5";

const PROMPT = `Sei un sistema di lettura documenti per un'impresa edile italiana.
Il file è un documento di spesa: DDT (documento di trasporto), scontrino o ricevuta carburante, fattura o ricevuta.
Estrai i dati e rispondi SOLO con un oggetto JSON valido, senza testo prima o dopo e senza blocchi di codice, con questa struttura:
{
  "supplier_name": string|null,      // ragione sociale del fornitore/emittente
  "supplier_vat": string|null,       // partita IVA del fornitore (solo cifre, senza IT)
  "doc_number": string|null,         // numero documento
  "doc_date": "YYYY-MM-DD"|null,     // data documento
  "total_amount": number|null,       // imponibile se distinguibile, altrimenti totale
  "vat_amount": number|null,         // importo IVA
  "liters": number|null,             // litri di carburante, se presenti
  "fuel_type": string|null,          // es. gasolio, benzina, AdBlue
  "plate": string|null,              // targa del mezzo, se presente
  "lines": [{"description": string, "quantity": number|null, "unit": string|null, "unit_price": number|null}],
  "confidence": number               // tra 0 e 1: quanto sei sicuro della lettura complessiva
}
Usa il punto come separatore decimale. Se un dato non è leggibile usa null. Non inventare dati.`;

export type OcrMedia = { base64: string; mediaType: string };

/** Estrae dalla risposta il primo oggetto JSON. */
function pickJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Risposta senza JSON");
  return JSON.parse(text.slice(start, end + 1));
}

/** Riconosce il tipo di file dai primi byte (le foto da telefono a volte hanno content-type generico). */
export function sniffMediaType(buf: Uint8Array, fallback?: string | null): string {
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50) return "image/png";
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) return "application/pdf";
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return "image/gif";
  if (buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) return "image/webp";
  return fallback ?? "application/octet-stream";
}

export async function extractDocument(media: OcrMedia, apiKey: string): Promise<OcrResult> {
  const client = new Anthropic({ apiKey });
  const fileBlock: Anthropic.ContentBlockParam =
    media.mediaType === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: media.base64 } }
      : {
          type: "image",
          source: {
            type: "base64",
            media_type: media.mediaType as "image/jpeg" | "image/png" | "image/gif" | "image/webp",
            data: media.base64,
          },
        };
  const msg = await client.messages.create({
    model: OCR_MODEL,
    max_tokens: 2000,
    messages: [{ role: "user", content: [fileBlock, { type: "text", text: PROMPT }] }],
  });
  const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return ocrResultSchema.parse(pickJson(text));
}

export const OCR_SUPPORTED = ["image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf"];
