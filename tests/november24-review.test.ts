import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import directory from "../src/data/official-directory.json" with { type: "json" };
import { platforms } from "../src/data/platforms.ts";
import { journeyProfiles } from "../src/data/journey-profiles.ts";
import { findJourneyProfile } from "../src/lib/journey.ts";
import { matchPlatform } from "../src/lib/matcher.ts";
import { platformIncidents } from "../src/data/incident-watch.ts";
import type { DiagnosticInput } from "../src/data/types.ts";

test("EY rejoint les PA actuelles, LegalInvoice conserve son historique sans rester recommandée", async () => {
  const ey = platforms.find(p => p.slug === "ey")!;
  assert.equal(ey.registeredAt.value, "2026-11-19");
  assert.equal(ey.officialStatus.checkedAt, "2026-11-24");
  assert.ok(!directory.pending.some(p => p.name === ey.officialName));
  for (const evidence of [ey.sendsInvoices, ey.receivesInvoices, ey.eReporting, ey.pricing]) assert.equal(evidence.value, null);
  assert.ok(!platforms.some(p => p.slug === "legalinvoice"));
  assert.ok(!journeyProfiles.some(p => p.platformSlug === "legalinvoice"));
  const archived = JSON.parse(await readFile(new URL("../docs/archives/platform-history-legalinvoice-2026-11-24.json", import.meta.url), "utf8"));
  assert.equal(archived.platform.officialName, "Legalinvoice by Tinexta Infocert");
  assert.equal(archived.platform.registeredAt.value, "2026-04-13");
  assert.equal(archived.journey.platformSlug, "legalinvoice");
});

test("Inexchange et MySupply gardent une identité commune, avec les dates officielles précisées", () => {
  assert.equal(findJourneyProfile("Inexchange"), "mysupply");
  assert.equal(findJourneyProfile("MySupply Aps"), "mysupply");
  const renamed = platforms.find(p => p.slug === "mysupply")!;
  assert.equal(renamed.officialName, "Inexchange ApS");
  assert.equal(renamed.registeredAt.value, "2026-03-03");
  assert.equal(platforms.find(p => p.slug === "open-bee")!.registeredAt.value, "2026-01-12");
  assert.equal(directory.pending.length, 5);
  assert.ok(directory.pendingSource.endsWith(".ods"));
});

test("Tiime : le seuil contractuel borne la recommandation gratuite à 1 000 factures mensuelles", () => {
  const tiime = platforms.find(p => p.slug === "tiime")!;
  const input: DiagnosticInput = { size: "micro", monthlyInvoices: 1000, freeOnly: true, noBankAccount: true, needsAccountantAccess: false, needsApi: false, needsInternationalReporting: false };
  assert.equal(tiime.allowance.value!.unlimited, false);
  assert.equal(tiime.allowance.value!.monthlyInvoices, 1000);
  assert.equal(matchPlatform(tiime, input).eligible, true);
  const exceeded = matchPlatform(tiime, { ...input, monthlyInvoices: 1001 });
  assert.equal(exceeded.eligible, false);
  assert.ok(exceeded.blockers.some(message => message.includes("dépasse le plafond")));
});

test("Maileva : modification du communiqué et populations distinctes ; la maintenance Divalto ne clôt pas l’investigation", () => {
  const maileva = platformIncidents.find(p => p.id === "maileva-security-confirmation-20261115")!;
  assert.match(maileva.limitations, /19 à 20 h 01 min 24 s UTC/);
  assert.equal(maileva.scope, "ecosystem_service");
  assert.deepEqual(maileva.platformSlugs, []);
  assert.ok(maileva.sourceIds.includes("laposte-maileva-20261115"));
  assert.ok(maileva.sourceIds.includes("laposte-maileva-update-20261124"));
  assert.match(maileva.summary, /20 000 clients entreprises/);
  assert.match(maileva.summary, /22 millions de destinataires/);
  const divalto = platformIncidents.find(p => p.id === "divalto-security-20261112")!;
  assert.equal(divalto.updatedAt, "2026-11-18T14:50:00Z");
  assert.equal(divalto.status, "monitoring");
  assert.equal(divalto.resolutionReportedAt, null);
});
