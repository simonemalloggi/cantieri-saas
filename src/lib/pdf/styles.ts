import { StyleSheet } from "@react-pdf/renderer";

export const C = { ink: "#1f2a33", muted: "#6b7785", line: "#d9dee3", soft: "#f3f5f7", brand: "#e8772e" };

export const s = StyleSheet.create({
  page: { paddingTop: 36, paddingBottom: 48, paddingHorizontal: 40, fontFamily: "Helvetica", fontSize: 9.5, color: C.ink, lineHeight: 1.35 },
  header: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 2, borderBottomColor: C.brand, paddingBottom: 8, marginBottom: 14 },
  company: { fontSize: 13, fontFamily: "Helvetica-Bold" },
  small: { fontSize: 8.5, color: C.muted },
  title: { fontSize: 16, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  h2: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 14, marginBottom: 6 },
  bold: { fontFamily: "Helvetica-Bold" },
  boxRow: { flexDirection: "row", gap: 10, marginBottom: 6 },
  box: { flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 3, padding: 8 },
  label: { fontSize: 7.5, color: C.muted, textTransform: "uppercase", marginBottom: 2 },
  table: { borderWidth: 1, borderColor: C.line, borderRadius: 2 },
  tr: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: C.line },
  th: { backgroundColor: C.soft, fontFamily: "Helvetica-Bold", fontSize: 8, paddingVertical: 4, paddingHorizontal: 5 },
  td: { paddingVertical: 4, paddingHorizontal: 5 },
  right: { textAlign: "right" },
  totalRow: { flexDirection: "row", backgroundColor: C.soft },
  sumBox: { marginTop: 10, borderWidth: 1, borderColor: C.ink, borderRadius: 3, padding: 10 },
  sumLine: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  sumBig: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: C.ink, marginTop: 4, paddingTop: 6, fontSize: 12, fontFamily: "Helvetica-Bold" },
  footer: { position: "absolute", bottom: 20, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: C.muted },
  signRow: { flexDirection: "row", gap: 30, marginTop: 36 },
  sign: { flex: 1, borderTopWidth: 1, borderTopColor: C.ink, paddingTop: 4, fontSize: 8.5, textAlign: "center" },
  photo: { width: "100%", height: 300, objectFit: "contain", backgroundColor: C.soft },
  photoBox: { marginBottom: 14 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  kpi: { width: "23.5%", borderWidth: 1, borderColor: C.line, borderRadius: 3, padding: 7 },
  kpiValue: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 2 },
});
