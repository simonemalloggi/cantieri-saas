import { ImageResponse } from "next/og";
import { APP_NAME } from "@/lib/labels";

export const alt = `${APP_NAME}: sai ogni sera quanto stai guadagnando su ogni cantiere`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Immagine di anteprima per i link condivisi. Usa il carattere predefinito, nessun font esterno. */
export default function OpengraphImage() {
  const rows: [string, string, string][] = [
    ["Urbanizzazione Le Fonti", "18,4%", "#2f8a55"],
    ["Piazzale logistico", "14,1%", "#c9930f"],
    ["Fognatura via Roma", "3,8%", "#c2453a"],
  ];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#1f2a33", padding: "64px 72px", color: "white" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 56, height: 56, borderRadius: 14, background: "#E07A1F", display: "flex" }} />
          <div style={{ fontSize: 34, fontWeight: 700 }}>{APP_NAME}</div>
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", gap: 56 }}>
          <div style={{ display: "flex", flexDirection: "column", flex: 1.25 }}>
            <div style={{ fontSize: 62, fontWeight: 800, lineHeight: 1.08, letterSpacing: -1.5 }}>
              Sai ogni sera quanto stai guadagnando su ogni cantiere.
            </div>
            <div style={{ marginTop: 26, fontSize: 26, color: "#b4bcc3" }}>Gestionale per imprese edili e movimento terra</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1, background: "white", borderRadius: 20, padding: 26, gap: 14 }}>
            <div style={{ fontSize: 18, color: "#5b6770", fontWeight: 600 }}>Margine previsto</div>
            {rows.map(([n, m, c]) => (
              <div key={n} style={{ display: "flex", alignItems: "center", gap: 14, borderTop: "1px solid #eceef0", paddingTop: 14 }}>
                <div style={{ width: 18, height: 18, borderRadius: 9, background: c }} />
                <div style={{ flex: 1, fontSize: 22, color: "#1f2a33", fontWeight: 600 }}>{n}</div>
                <div style={{ fontSize: 24, color: "#1f2a33", fontWeight: 800 }}>{m}</div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", height: 8, width: 160, borderRadius: 4, background: "#E07A1F" }} />
      </div>
    ),
    { ...size },
  );
}
