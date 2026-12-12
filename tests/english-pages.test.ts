import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { platforms } from "../src/data/platforms.ts";

const translations = JSON.parse(readFileSync(new URL("../src/translations/en.json", import.meta.url), "utf8")) as Record<string, string>;

test("les traductions préservent les noms des plateformes et les identifiants techniques", () => {
  const names = new Set([
    ...platforms.map(platform => platform.displayName),
    "Ami Compta", "ConsonanceWeb", "Copilote", "Crédit Mutuel", "Facnote", "Néoexpert",
    "PA Référence", "PA Intégral", "Seres", "Sage Intacct", "Cyberattaque.org",
    "Cecurity", "Ciel Données Mobiles", "DGFiP", "SIREN", "SIRET", "UBL", "CII",
    "Factur-X", "Peppol", "MCP", "CNIL", "PPF", "242 nonies B",
  ]);
  const terms = [...names].map(name => {
    const literal = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?<![\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`, "iu");
  });
  const addresses = (s: string) => s.match(/[\w.+-]+@[\w.-]+\.[\w]{2,}/g)?.sort() ?? [];
  for (const [source, target] of Object.entries(translations)) {
    assert.ok(target.trim(), source);
    assert.deepEqual(addresses(target), addresses(source));
    for (const term of terms) if (term.test(source)) assert.match(target, term);
  }
});

test("les prix en euros gardent leur valeur et leurs décimales en anglais", () => {
  for (const [source, target] of Object.entries(translations)) {
    const prices = new Set(Array.from(target.matchAll(/€(\d+(?:,\d{3})*(?:\.\d+)?)/gu),
      match => Number(match[1]!.replaceAll(",", ""))));
    for (const match of source.matchAll(/(\d+(?: \d{3})*(?:,\d+)?)\s*€/gu)) {
      const expected = Number(match[1]!.replaceAll(" ", "").replace(",", "."));
      assert.ok(prices.has(expected), `Montant ${match[1]} € absent de la traduction de « ${source} »`);
    }
    assert.doesNotMatch(target, /\d[.,]?€\d/u, source);
  }
});

test("les sigles techniques et les fuseaux ne changent pas à la traduction", () => {
  const acronyms = /\b(?:AP|ERP|EAI|EDI|OCR|AFE|CMK|PDF|DPA|ENTROPICS|SLA|CET|CEST|UTC|SRCI|TRESO2|IBAN|B2B|B2C|API|SDK)\b/gu;
  for (const [source, target] of Object.entries(translations)) {
    for (const [name] of source.matchAll(acronyms)) {
      assert.match(target, new RegExp(`\\b${name}s?\\b`, "u"), source);
    }
  }
});

test("les conditions de gratuité et les montants TTC gardent leur sens", () => {
  const free = translations["Application de facturation électronique annoncée gratuite et sans limite dans le temps"];
  assert.match(free!, /free/i);
  assert.match(free!, /no time limit|indefinitely|without a time limit/i);
  const total = translations["Base TVA + TVA correspond au total TTC"];
  assert.match(total!, /taxable amount|VAT base/i);
  assert.match(total!, /total including VAT|VAT-inclusive total/i);
  assert.match(translations["HT par mois"]!, /excluding VAT|excl\. VAT/i);
  assert.doesNotMatch(translations["Explorer les offres gratuites sans compte imposé"]!, /taxed/i);
  assert.match(translations["Explorer les offres gratuites sans compte imposé"]!, /bank account/i);
});
