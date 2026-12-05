export const DOCUMENT_CATEGORIES = ["contratto", "pos", "permesso", "durc", "verbale", "progetto", "altro"] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export const DOCUMENT_CATEGORY_LABEL: Record<string, string> = {
  contratto: "Contratto",
  pos: "POS",
  permesso: "Permesso / autorizzazione",
  durc: "DURC",
  verbale: "Verbale",
  progetto: "Progetto",
  altro: "Altro",
};
