import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const reader = fileURLToPath(new URL("../scripts/lib/read-official-xlsx.py", import.meta.url));
const fixture = `import io,zipfile,base64,json,sys
o=json.loads(sys.stdin.read());b=io.BytesIO()
ns='xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"'
cell=lambda s:'<table:table-cell><text:p>'+s+'</text:p></table:table-cell>'
row='<table:table-row>'+cell('Entreprise <text:span>Test</text:span>')+cell('Rue')+cell('00196')+cell('Rome')+cell('https://example.org/')+cell('contact@example.org')+'</table:table-row>'
sheet='<table:table><table:table-row>'+cell('Titre')+'</table:table-row><table:table-row/>'+o.get('row',row)+'<table:table-row table:number-rows-repeated="1048573"><table:table-cell table:number-columns-repeated="1022"/></table:table-row></table:table>'
body=o.get('body','<office:document-content '+ns+'><office:body><office:spreadsheet>'+sheet+'</office:spreadsheet></office:body></office:document-content>')
with zipfile.ZipFile(b,'w',compression=zipfile.ZIP_DEFLATED) as z:
 z.writestr('mimetype',o.get('mimetype','application/vnd.oasis.opendocument.spreadsheet'))
 z.writestr('content.xml',body.encode(o.get('encoding','utf-8')))
 if o.get('duplicate'):z.writestr('content.xml',body)
 if o.get('traversal'):z.writestr('../outside','unused')
print(base64.b64encode(b.getvalue()).decode())`;

function read(options: Record<string, unknown> = {}) {
  const made = spawnSync("python3", ["-c", fixture], { input: JSON.stringify(options), encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
  assert.equal(made.status, 0, made.stderr);
  return spawnSync("python3", [reader], { input: Buffer.from(made.stdout.trim(), "base64"), encoding: "utf8", timeout: 20_000 });
}

test("ODS DGFiP : texte enrichi, code postal et lignes vides répétées sont préservés sans expansion", () => {
  const result = read();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), [["Entreprise Test", "Rue", "00196", "Rome", "https://example.org/", "contact@example.org", ""]]);
  const dated = read({ row: '<table:table-row><table:table-cell><text:p>Entreprise</text:p></table:table-cell><table:table-cell table:number-columns-repeated="5"/><table:table-cell office:value-type="date" office:date-value="2026-11-19"><text:p>19/11/26</text:p></table:table-cell></table:table-row>' });
  assert.equal(dated.status, 0, dated.stderr);
  assert.equal(JSON.parse(dated.stdout)[0][6], "2026-11-19");
});

test("ODS DGFiP : formules et répétitions renseignées ou excessives sont refusées", () => {
  for (const row of [
    '<table:table-row><table:table-cell table:formula="of:=1+1"><text:p>Entreprise</text:p></table:table-cell></table:table-row>',
    '<table:table-row table:number-rows-repeated="2"><table:table-cell><text:p>Entreprise</text:p></table:table-cell></table:table-row>',
    '<table:table-row table:number-rows-repeated="1048577"/>',
    '<table:table-row><table:table-cell table:number-columns-repeated="16385"/></table:table-row>',
    '<table:table-row table:number-rows-repeated="0"/>',
  ]) assert.notEqual(read({ row }).status, 0);
});

test("ODS DGFiP : XML externe, archive ambiguë, type et chemins invalides restent bloquants", () => {
  for (const options of [
    { body: '<!DOCTYPE x [<!ENTITY x "test">]><x/>' },
    { body: '<?xml version="1.0" encoding="UTF-16"?><!DOCTYPE x [<!ENTITY x "test">]><x/>', encoding: "utf-16" },
    { body: "a".repeat(4 * 1024 * 1024 + 1) },
    { duplicate: true }, { traversal: true }, { mimetype: "text/html" },
  ]) assert.notEqual(read(options).status, 0);
});

test("ODS DGFiP : une feuille vide ou une date invalide ne produit pas d’annuaire", () => {
  assert.notEqual(read({ row: '<table:table-row/>' }).status, 0);
  assert.notEqual(read({ row: '<table:table-row><table:table-cell office:value-type="date" office:date-value="2026-02-30"><text:p>Date</text:p></table:table-cell></table:table-row>' }).status, 0);
});
