// Esecuzione: npx tsx tests/fatturapa.test.ts
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { parseFatturaPA, normalizeDocNumber, FatturaPAError } from "../src/lib/fatturapa/parse";

const xml = readFileSync(new URL("./fixtures/fattura-esempio.xml", import.meta.url), "utf8");
const [f] = parseFatturaPA(xml);
console.log(JSON.stringify(f, null, 2));
assert.equal(f.supplier.name, "Edil Tubi spa");
assert.equal(f.supplier.vat, "02222222222");
assert.equal(f.number, "FT/2026/0458");
assert.equal(f.date, "2026-11-30");
assert.equal(f.taxable, 3800);
assert.equal(f.vat, 836);
assert.equal(f.total, 4636);
assert.equal(f.lines.length, 3);
assert.equal(f.lines[0].quantity, 120);
assert.equal(f.lines[2].quantity, null);
assert.deepEqual(f.ddt.map((d) => normalizeDocNumber(d.number)), ["1105", "1109", "1113"]);
assert.equal(normalizeDocNumber("DDT-1109"), "1109");
assert.equal(normalizeDocNumber("DDT 4471"), "4471");
assert.equal(normalizeDocNumber("ddt n. 0012/A"), "12A");
assert.equal(normalizeDocNumber("NUM5"), "5");
assert.equal(normalizeDocNumber("AB-12"), "AB12");
assert.throws(() => parseFatturaPA("0\x82\x01binario"), FatturaPAError);
assert.throws(() => parseFatturaPA("<root><a></root>"), FatturaPAError);
const credit = parseFatturaPA(xml.replace("<TipoDocumento>TD01", "<TipoDocumento>TD04"))[0];
assert.equal(credit.taxable, -3800);
console.log("OK: parser FatturaPA");
