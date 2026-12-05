import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { PdfImage } from "./types";

type SB = Awaited<ReturnType<typeof createClient>>;

/** Scarica un'immagine dal bucket (signed URL lato server) e la prepara per react-pdf (solo JPG/PNG). */
export async function loadImage(sb: SB, path: string): Promise<PdfImage | null> {
  try {
    const { data } = await sb.storage.from("files").createSignedUrl(path, 300);
    if (!data?.signedUrl) return null;
    const res = await fetch(data.signedUrl, { cache: "no-store" });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf[0] === 0xff && buf[1] === 0xd8) return { data: buf, format: "jpg" };
    if (buf[0] === 0x89 && buf[1] === 0x50) return { data: buf, format: "png" };
    return null; // HEIC/WebP non supportati dal motore PDF
  } catch {
    return null;
  }
}

export async function loadImages<T extends { path: string }>(sb: SB, items: T[], concurrency = 4) {
  const out: (PdfImage | null)[] = new Array(items.length).fill(null);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await loadImage(sb, items[k].path);
      }
    }),
  );
  return out;
}
