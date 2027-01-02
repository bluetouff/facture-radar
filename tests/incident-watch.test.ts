import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { platformIncidents, validateIncidents, incidentsForPlatform, incidentWatchCorpus, incidentResearch, incidentFeeds, securityReview } from "../src/data/incident-watch.ts";
import { renderIncidentRss } from "../src/lib/incident-rss.ts";
import { SaxesParser } from "saxes";
import { parseWatchSource, watchSources, compareCandidates, FEED_LIMIT } from "../scripts/lib/incident-feeds.mjs";
import { getPlatform, getResourceByUri } from "../src/mcp/corpus.ts";
import directory from "../src/data/official-directory.json" with { type: "json" };
import { platforms } from "../src/data/platforms.ts";
import { researchForPlatform } from "../src/data/platform-research.ts";
import { matchPlatform } from "../src/lib/matcher.ts";
import { formatIncidentDate, incidentDateAfter } from "../src/lib/incident-dates.ts";

test("VosFactures : la notification relayée reste attribuée au prestataire", () => {
  const watch = incidentsForPlatform("vosfactures");
  assert.equal(watch.feeds.length, 0);
  assert.equal(watch.incidents.length, 2);
  const event = watch.incidents.find(item => item.kind === "security")!;
  assert.equal(event.kind, "security");
  assert.equal(event.scope, "upstream");
  assert.equal(event.verification, "relayed_notice");
  assert.equal(event.status, "investigating");
  assert.equal(event.startedAt, null);
  assert.equal(event.detectedAt, "2026-09-28");
  assert.equal(event.firstReportedAt, "2026-10-01");
  assert.equal(event.resolutionReportedAt, null);
  assert.match(event.affectedService!, /VosFactures.*Fakturownia/);
  assert.match(event.summary, /Factuali déclare épargnés les services de facturation électronique/);
  assert.match(event.summary, /invalidation des codes API est annoncée pour le 1er octobre/);
  assert.match(event.limitations, /bornes historiques des données polonaises/);
  assert.equal(platformIncidents.filter(item => item.scope === "pa").length, 37);
  assert.throws(() => validateIncidents([{ ...event, verification: "primary_notice" }]));
  for (const id of event.sourceIds) assert.ok(incidentWatchCorpus().sources.some(source => source.id === id));
  assert.deepEqual(getPlatform("vosfactures")!.incidentWatch.incidents, watch.incidents);
  const rss = renderIncidentRss([event]);
  assert.match(rss, /Notification relayée/);
  assert.match(rss, /Dépendance externe/);
  assert.match(rss, /Factuali déclare épargnés/);
  assert.ok(!rss.includes("<pubDate>"));
});

test("les avis manuels sont publiés pour Cecurity malgré l’absence de flux", () => {
  const watch = incidentsForPlatform("cecurity");
  assert.equal(watch.feeds.length, 0);
  assert.equal(watch.incidents.length, 13);
  assert.equal(watch.coverage.status, "partial");
  assert.deepEqual(getPlatform("cecurity")!.incidentWatch.incidents, watch.incidents);
  const security = watch.incidents.find(event => event.kind === "security")!;
  assert.equal(security.scope, "connected_service");
  assert.equal(security.affectedService, "Welyb / Portail AGIRIS CONNECT");
  assert.equal(security.verification, "relayed_notice");
  assert.equal(security.detectedAt, "2026-09-01");
  assert.equal(security.startedAt, null);
  for (const id of [...security.sourceIds, ...security.relationship!.sourceIds]) assert.ok(incidentWatchCorpus().sources.some(source => source.id === id));
  assert.throws(() => validateIncidents([{ ...security, verification: "primary_notice" }]));
  assert.throws(() => validateIncidents([{ ...security, affectedService: undefined }]));
  assert.throws(() => validateIncidents([{ ...security, relationship: undefined }]));
  assert.throws(() => validateIncidents([{ ...security, relationship: { note: "Lien supposé", sourceIds: security.sourceIds } }]));
  const xml = renderIncidentRss([security]);
  assert.match(xml, /Notification relayée/);
  assert.match(xml, /impact sur la PA Cecurity/);
  assert.match(xml, /frenchbreaches\.com/);
  assert.ok(!xml.includes("<pubDate>"));
});

test("la suspension AIFE reste un avis PA distinct de la fuite chez le prestataire", () => {
  const events = incidentsForPlatform("vosfactures").incidents;
  const security = events.find(event => event.kind === "security")!;
  const suspension = events.find(event => event.id === "vosfactures-aife-suspension-20261002")!;
  assert.equal(security.scope, "upstream");
  assert.equal(security.startedAt, null);
  assert.match(security.summary, /copie d’une grande partie de sa base/);
  assert.match(security.limitations, /extraction effective restent à préciser/);
  assert.equal(suspension.kind, "availability");
  assert.equal(suspension.scope, "pa");
  assert.equal(suspension.verification, "relayed_notice");
  assert.equal(suspension.firstObservedAt, "2026-10-02");
  assert.equal(suspension.firstReportedAt, null);
  assert.equal(suspension.startedAt, "2026-10-01");
  assert.equal(suspension.status, "monitoring");
  assert.equal(suspension.updatedAt, "2026-11-03");
  assert.equal(suspension.resolutionReportedAt, null);
  const source = incidentWatchCorpus().sources.find(source => source.id === suspension.sourceIds[0])!;
  assert.equal(source.publisher, "AIFE");
  assert.equal(source.type, "institutional");
  assert.ok(directory.approved.some(entry => entry.name === "VosFactures"));
  assert.ok(!renderIncidentRss([suspension]).includes("<pubDate>"));
  assert.match(renderIncidentRss([suspension]), /Notification relayée/);
  assert.ok(platformIncidents.indexOf(suspension) < platformIncidents.findIndex(event => event.id === "welyb-cecurity-consultation-20260904"));
  assert.throws(() => validateIncidents([{ ...suspension, firstObservedAt: null, startedAt: null, updatedAt: null }]));
});

test("les avis Sage et Esker conservent les périmètres et les résolutions inconnues", () => {
  const sage = platformIncidents.find(event => event.id === "sage-kt4m889tbj9p")!;
  const esker = platformIncidents.find(event => event.id === "esker-response-e-20261001")!;
  assert.equal(sage.scope, "pa");
  assert.equal(sage.status, "resolved");
  assert.match(sage.summary, /E-Reporting/);
  assert.equal(esker.scope, "publisher_service");
  assert.equal(esker.status, "unknown");
  assert.equal(esker.updatedAt, "2026-10-01");
  assert.equal(sage.startedAt, null);
  assert.equal(sage.resolutionReportedAt, "2026-10-05T08:56:53Z");
  assert.equal(esker.startedAt, null);
  assert.equal(esker.resolutionReportedAt, null);
});

test("revue du 4 octobre : alertes regroupées et attribution limitée au service documenté", () => {
  const weproc = platformIncidents.find(event => event.id === "weproc-piste-20261003")!;
  assert.equal(weproc.scope, "upstream");
  assert.equal(weproc.status, "resolved");
  assert.equal(weproc.sourceIds.length, 7);
  assert.equal(weproc.startedAt, null);
  assert.match(weproc.limitations, /panne continue/);
  const myunisoft = platformIncidents.find(event => event.id === "myunisoft-connection-20261002")!;
  assert.equal(myunisoft.scope, "publisher_service");
  assert.equal(myunisoft.sourceIds.length, 2);
  assert.equal(myunisoft.status, "resolved");
  assert.equal(myunisoft.resolutionReportedAt, "2026-10-05");
  assert.match(myunisoft.limitations, /borne de fin de calendrier/);
  const esker = platformIncidents.find(event => event.id === "esker-interconnexion-pa-20261002")!;
  assert.equal(esker.scope, "pa");
  assert.equal(esker.status, "unknown");
  assert.equal(esker.resolutionReportedAt, null);
  assert.match(esker.summary, /5 octobre/);
  const fiducial = platformIncidents.find(event => event.id === "fiducial-client-onpremise-20261001")!;
  const welyb = platformIncidents.find(event => event.id === "welyb-acces-20261002")!;
  for (const event of [fiducial, welyb]) {
    assert.equal(event.scope, "ecosystem_service");
    assert.deepEqual(event.platformSlugs, []);
    assert.ok(platforms.every(platform => !incidentsForPlatform(platform.slug).incidents.includes(event)));
  }
  assert.equal(fiducial.verification, "primary_notice");
  assert.equal(fiducial.resolutionReportedAt, null);
  assert.equal(welyb.status, "resolved");
  assert.equal(platformIncidents.filter(event => event.kind === "security").length, 17);
});

test("nouvelles précisions de fiches : droits, portabilité et prix sans extrapolation", () => {
  assert.equal(platforms.find(platform => platform.slug === "macompta")!.accountantAccess.value, true);
  assert.match(researchForPlatform("ipaidthat").exitTerms.note!, /10 jours/);
  assert.equal(researchForPlatform("ipaidthat").exitTerms.value!.bulkExport, null);
  assert.equal(researchForPlatform("ipaidthat").exitTerms.value!.postTerminationAccess, null);
  const flowie = platforms.find(platform => platform.slug === "flowie")!;
  assert.equal(flowie.pricing.value!.monthlyFrom, null);
  assert.deepEqual(flowie.pricing.value!.freeFor, []);
  assert.match(flowie.pricing.note!, /24 par mois et 300 par an/);
});

test("dates au jour près, détection et résolution sans date restent fidèles à la source", () => {
  assert.equal(formatIncidentDate("2026-09-14"), "14 sept. 2026");
  assert.equal(formatIncidentDate(null), "Date non publiée");
  assert.match(formatIncidentDate("2026-09-14T10:30:00Z"), /12:30/);
  // An offset timestamp falling on the next Paris day must not escape the date check.
  assert.equal(incidentDateAfter("2026-09-16T23:30:00Z", "2026-09-16"), true);
  assert.equal(incidentDateAfter("2026-09-14T23:30:00+02:00", "2026-09-14"), false);
  const event = platformIncidents.find(event => event.id === "welyb-cecurity-consultation-20260904")!;
  assert.equal(event.status, "resolved");
  assert.equal(event.firstReportedAt, null);
  assert.equal(event.updatedAt, null);
  assert.equal(event.resolutionReportedAt, null);
  const xml = renderIncidentRss([event]);
  assert.ok(!xml.includes("<pubDate>"));
  assert.match(xml, /Date non publiée/);
  for (const change of [{ startedAt: "2026-09-31" }, { startedAt: "2026-08-01" }, { startedAt: null }, { detectedAt: "2026-09-02" }, { resolutionReportedAt: "2026-09-03" }, { updatedAt: "2026-11-25" }]) assert.throws(() => validateIncidents([{ ...event, ...change }]));
  const dated = platformIncidents.find(event => event.updatedAt?.includes("T"))!;
  assert.match(renderIncidentRss([dated]), /<pubDate>/);
});

test("les avis distinguent PA, application et dépendance sans durée inventée", () => {
  assert.equal(platformIncidents.length, 204);
  assert.equal(platformIncidents.filter(event => event.scope === "pa").length, 37);
  assert.equal(platformIncidents.find(event => event.id === "esker-french-b2b-20260915")!.status, "unknown");
  assert.equal(incidentsForPlatform("pennylane").incidents.find(event => event.id === "pennylane-rqvcqnkmj9bl")?.scope, "publisher_service");
  assert.equal(incidentsForPlatform("pennylane").incidents[0]?.id, "pennylane-89tj6by624nx");
  assert.equal(incidentsForPlatform("pennylane").incidents[0]?.scope, "pa");
  assert.equal(platformIncidents.find(event => event.id === "welyb-cecurity-consultation-20260904")!.startedAt, "2026-09-04");
  assert.equal(incidentsForPlatform("abby").coverage.status, "partial");
  assert.equal(incidentsForPlatform("qonto").incidents.length, 0);
  assert.match(incidentsForPlatform("qonto").coverage.note, /reste à vérifier séparément/);
  assert.equal(incidentWatchCorpus().coverage.length, 159);
});

test("revue du 10 octobre : avis regroupés, onboarding et connecteur hors PA", () => {
  assert.ok(!platformIncidents.some(event => event.id === "sage-qm1bs54xn545"));
  const sageCoverage = incidentsForPlatform("sage").coverage;
  assert.ok(sageCoverage.sourceIds.some(id => id === "sage-onboarding-20261010"));
  assert.ok(incidentWatchCorpus().sources.some(source => source.id === "sage-onboarding-20261010"));
  const esker = platformIncidents.find(event => event.id === "esker-affichage-20261009")!;
  assert.equal(esker.scope, "publisher_service");
  assert.equal(esker.sourceIds.length, 5);
  assert.equal(esker.status, "unknown");
  assert.equal(esker.startedAt, null);
  assert.equal(esker.resolutionReportedAt, null);
  const connector = platformIncidents.find(event => event.id === "welyb-neoexpert-20261007")!;
  assert.equal(connector.scope, "ecosystem_service");
  assert.deepEqual(connector.platformSlugs, []);
  assert.equal(connector.firstReportedAt, "2026-10-07");
  assert.equal(connector.firstObservedAt, "2026-10-10");
  assert.ok(platforms.every(platform => !incidentsForPlatform(platform.slug).incidents.includes(connector)));
  const catchup = platformIncidents.find(event => event.id === "welyb-envois-20260925")!;
  assert.equal(catchup.status, "resolved");
  assert.equal(catchup.resolutionReportedAt, "2026-10-08");
  assert.equal(platformIncidents.filter(event => event.kind === "security").length, 17);
});

test("revue du 14 octobre : flux français, dépendance et avis sans date restent distincts", () => {
  for (const id of ["sage-s1t694g66bw6", "tungsten-france-20261013"]) {
    const event = platformIncidents.find(item => item.id === id)!;
    assert.equal(event.scope, "pa");
    assert.equal(event.kind, "availability");
    assert.equal(event.startedAt, id === "tungsten-france-20261013" ? "2026-10-12T06:51:00Z" : null);
    assert.match(event.firstReportedAt!, /^2026-10-13T/);
  }
  const connector = platformIncidents.find(item => item.id === "welyb-cecurity-recuperation-20261014")!;
  assert.equal(connector.scope, "connected_service");
  assert.deepEqual(connector.platformSlugs, ["cecurity"]);
  const ecosystem = platformIncidents.find(item => item.id === "welyb-ami-compta-20261014")!;
  assert.equal(ecosystem.scope, "ecosystem_service");
  assert.deepEqual(ecosystem.platformSlugs, []);
  for (const event of [connector, ecosystem]) {
    assert.equal(event.firstObservedAt, "2026-10-14");
    assert.equal(event.firstReportedAt, null);
    assert.equal(event.updatedAt, event.id === connector.id ? "2026-10-29" : null);
    assert.equal(event.startedAt, null);
    assert.ok(!renderIncidentRss([event]).includes("<pubDate>"));
  }
  const spendesk = platformIncidents.find(item => item.id === "spendesk-3ds-20261007")!;
  assert.equal(spendesk.scope, "upstream");
  assert.equal(spendesk.status, "resolved");
  assert.equal(spendesk.resolutionReportedAt, "2026-10-23T12:36:45Z");
  assert.equal(platformIncidents.find(item => item.id === "welyb-notifications-20261005")!.resolutionReportedAt, "2026-10-09");
});

test("macompta.fr conserve les deux sources de presse à part du communiqué de reprise", () => {
  const notices = platformIncidents.filter(event => event.platformSlugs.includes("macompta"));
  assert.equal(notices.length, 1);
  const event = notices[0];
  assert.ok(event);
  assert.equal(event.kind, "security");
  assert.equal(event.scope, "publisher_service");
  assert.equal(event.verification, "primary_notice");
  assert.equal(event.detectedAt, "2026-11-30T20:00:00Z");
  assert.equal(event.firstReportedAt, "2026-12-02T17:00:00Z");
  assert.equal(event.updatedAt, "2026-12-04T11:00:00Z");
  assert.ok(event.sourceIds.includes("macompta-reprise-20261204"));
  assert.equal(event.startedAt, null);
  assert.equal(event.resolutionReportedAt, null);
  assert.equal(event.status, "investigating");
  const report = event.unconfirmedReport;
  assert.ok(report);
  const [reportSource] = report.sourceIds;
  assert.ok(report.sourceIds.includes("macompta-notification-20261209"));
  assert.equal(report.sourceIds.length, 2);
  assert.throws(() => validateIncidents([{ ...event, unconfirmedReport: { ...report, sourceIds: [] } }]));
  assert.throws(() => validateIncidents([{ ...event, unconfirmedReport: { ...report, sourceIds: [reportSource, event.sourceIds[0]] } }]), /Signalement distinct/);
  assert.equal(incidentWatchCorpus().sources.find(source => source.id === reportSource)?.type, "press");
  assert.ok(getPlatform("macompta")?.sources.some(source => source.id === reportSource));
  assert.ok(!event.sourceIds.includes(reportSource));
  assert.throws(() => validateIncidents([{ ...event, unconfirmedReport: { ...report, sourceIds: [event.sourceIds[0]] } }]), /Signalement distinct/);
});

test("Oxatis reste rattachée au service de boutiques et hors des incidents de la PA Lundi Matin", () => {
  const corpus = incidentWatchCorpus();
  const event = corpus.incidents.find(item => item.id === "oxatis-security-20261207");
  assert.ok(event);
  assert.equal(event.kind, "security");
  assert.equal(event.verification, "relayed_notice");
  assert.equal(event.scope, "ecosystem_service");
  assert.deepEqual(event.platformSlugs, []);
  assert.equal(event.firstReportedAt, "2026-12-07");
  assert.equal(event.startedAt, null);
  assert.ok(corpus.sources.some(source => source.id === event.relationship?.sourceIds[0] && source.type === "documentation"));
  assert.ok(!incidentsForPlatform("lundi-matin").incidents.includes(event));
});

test("relecture de décembre : retards Spendesk et avis Esker retiré gardent des états distincts", () => {
  const spendesk = platformIncidents.find(item => item.id === "spendesk-09y3xq0gmxmw");
  assert.ok(spendesk);
  assert.equal(spendesk.status, "resolved");
  assert.equal(spendesk.updatedAt, "2026-12-10T09:40:25Z");
  assert.equal(spendesk.scope, "publisher_service");
  assert.equal(spendesk.resolutionReportedAt, spendesk.updatedAt);
  const france = platformIncidents.find(item => item.id === "spendesk-c0jwhlngm5hm")!;
  assert.equal(france.scope, "pa");
  assert.equal(france.firstReportedAt, "2026-12-10T09:42:00Z");
  assert.equal(france.updatedAt, "2026-12-11T08:29:44Z");
  assert.equal(france.status, "monitoring");
  assert.equal(france.startedAt, null);
  assert.equal(france.resolutionReportedAt, null);
  const esker = platformIncidents.find(item => item.id === "esker-k-processing-20261201");
  assert.ok(esker);
  assert.equal(esker.checkedAt, "2026-12-09");
  assert.equal(esker.status, "unknown");
  assert.equal(esker.resolutionReportedAt, null);
  assert.equal(platforms.find(item => item.slug === "esker")?.eReporting.checkedAt, "2026-12-09");
  assert.ok(!platformIncidents.some(event => event.sourceIds.includes("esker-e-reporting-20261209")));
});

test("les nouvelles alertes de service, la notification Moselis et la maintenance Esker gardent leur périmètre", () => {
  for (const id of ["weproc-1151481", "fulll-1150970", "sage-tj09vfyq8stm"]) {
    const event = platformIncidents.find(item => item.id === id)!;
    assert.equal(event.scope, "publisher_service");
    assert.equal(event.kind, "availability");
    assert.equal(event.status, "resolved");
  }
  const notices = platformIncidents.filter(item => item.sourceIds.includes("moselis-maileva-20261211"));
  assert.equal(notices.length, 1);
  assert.equal(notices[0]!.id, "maileva-security-confirmation-20261115");
  assert.equal(notices[0]!.updatedAt, "2026-12-11");
  assert.equal(notices[0]!.detectedAt, null);
  assert.equal(platformIncidents.filter(item => item.kind === "security").length, 17);
  assert.ok(securityReview.findings.some(item => item.sourceIds.includes("esker-maintenance-20261211")));
  assert.ok(!platformIncidents.some(item => item.sourceIds.includes("esker-maintenance-20261211")));
});

test("recherche nominative terminée pour les 159 PA, couverture historique conservée séparément", () => {
  assert.equal(securityReview.status, "public_search_completed");
  assert.equal(securityReview.platformCount, platforms.length);
  assert.equal(incidentResearch.filter(item => item.status === "searched").length, 159);
  const refreshed = new Map([["basware", "2026-12-24"], ["ipaidthat", "2027-01-02"], ["sellsy", "2027-01-02"], ["sovos", "2027-01-02"]]);
  assert.ok(incidentResearch.every(item => item.checkedAt === (refreshed.get(item.platformSlug) ?? "2026-12-12")));
  for (const slug of ["befresh", "factureapp", "insiders-technologies", "kalanda", "my-eddy", "ratioo"]) {
    const research = incidentResearch.find(item => item.platformSlug === slug)!;
    assert.equal(research.status, "searched");
    assert.equal(research.checkedAt, "2026-12-12");
    assert.equal(incidentsForPlatform(slug).security.status, "public_search_completed");
    assert.equal(getPlatform(slug)!.incidentWatch.security.status, "public_search_completed");
    assert.equal(incidentsForPlatform(slug).coverage.checkedAt, null);
  }
  assert.equal(incidentsForPlatform("introuvable").security.status, "not_reviewed");
});

test("Sage eFacture : le bandeau non daté conserve l’observation et un périmètre éditeur", () => {
  const event = platformIncidents.find(item => item.id === "sage-efacture-archivage-20261020")!;
  assert.equal(event.scope, "publisher_service");
  assert.equal(event.kind, "availability");
  assert.equal(event.status, "unknown");
  assert.equal(event.firstObservedAt, "2026-10-20");
  for (const key of ["startedAt", "detectedAt", "firstReportedAt", "resolutionReportedAt", "updatedAt"] as const) assert.equal(event[key], null);
  assert.ok(!renderIncidentRss([event]).includes("<pubDate>"));
  assert.match(event.limitations, /maintenance planifiée.*exclue du décompte/);
});

test("SPS : interface perturbée et flux conservés, collecte quotidienne sur l’origine officielle", () => {
  const event = platformIncidents.find(item => item.id === "sps-fulfillment-20261012")!;
  const watch = incidentsForPlatform("sps-commerce");
  assert.equal(event.scope, "publisher_service");
  assert.equal(event.status, "resolved");
  assert.equal(event.startedAt, null);
  assert.equal(event.firstReportedAt, "2026-10-12T13:02:55Z");
  assert.equal(event.resolutionReportedAt, "2026-10-12T15:07:48Z");
  assert.match(event.summary, /traitement des documents et les flux de données continuent normalement/);
  assert.deepEqual(watch.security.feedIds, ["sps-commerce"]);
  assert.equal(watch.feeds.length, 1);
  const feed = watchSources.find(source => source.id === "sps-commerce")!;
  const body = (url: string) => `<rss><channel><item><title>Fulfillment</title><link>${url}</link><pubDate>Mon, 12 Oct 2026 15:07:48 GMT</pubDate><description>Resolved</description></item></channel></rss>`;
  const now = Date.parse("2026-10-20T14:00:00Z");
  const [candidate] = parseWatchSource(feed, body("https://status.spscommerce.com/incidents/2v3vj2qbwfzr"), now);
  assert.equal(candidate.id, "sps-commerce-2v3vj2qbwfzr");
  assert.equal(candidate.publishedAt, "2026-10-12T15:07:48.000Z");
  for (const url of ["https://status.spscommerce.com.evil.example/incidents/abc", "http://127.0.0.1/incidents/abc", "https://status.spscommerce.com/admin"]) assert.throws(() => parseWatchSource(feed, body(url), now));
});

test("revue du 20 octobre : clôtures datées et retraits conservent leurs états propres", () => {
  const sage = platformIncidents.find(event => event.id === "sage-s1t694g66bw6")!;
  assert.equal(sage.status, "resolved");
  assert.equal(sage.resolutionReportedAt, "2026-10-14T16:05:32Z");
  assert.equal(sage.startedAt, null);
  const tungsten = platformIncidents.find(event => event.id === "tungsten-france-20261013")!;
  assert.equal(tungsten.status, "resolved");
  assert.equal(tungsten.resolutionReportedAt, "2026-10-19T11:30:54.571Z");
  assert.equal(tungsten.updatedAt, "2026-10-19T11:30:54.571Z");
  const connection = platformIncidents.find(event => event.id === "welyb-cecurity-connexion-20260914")!;
  const retrieval = platformIncidents.find(event => event.id === "welyb-cecurity-recuperation-20261014")!;
  assert.equal(connection.status, "resolved");
  assert.equal(connection.resolutionReportedAt, "2026-10-16");
  assert.equal(retrieval.status, "resolved");
  assert.equal(retrieval.resolutionReportedAt, "2026-10-29");
  assert.equal(platformIncidents.find(event => event.id === "welyb-neoexpert-20261007")!.status, "resolved");
  for (const id of ["esker-affichage-20261009", "chorus-pro-depot-pdf-20261006"]) {
    const event = platformIncidents.find(event => event.id === id)!;
    assert.equal(event.status, "unknown");
    assert.equal(event.resolutionReportedAt, null);
  }
});

test("nouveaux avis : attribution Veryswing corrigée et notifications Spendesk distinctes du rétablissement", () => {
  const veryswing = platformIncidents.find(event => event.id === "veryswing-analyse-documents-20261014")!;
  assert.equal(veryswing.scope, "publisher_service");
  assert.equal(veryswing.sourceIds.length, 2);
  assert.equal(veryswing.status, "resolved");
  assert.match(veryswing.summary, /traitement interne de Veryswing/);
  assert.match(veryswing.summary, /écarte une indisponibilité de Mindee/);
  assert.equal(veryswing.startedAt, "2026-10-14T12:40:00Z");
  assert.equal(veryswing.resolutionReportedAt, null);
  const spendesk = platformIncidents.find(event => event.id === "spendesk-einvoices-20261015")!;
  assert.equal(spendesk.scope, "publisher_service");
  assert.equal(spendesk.startedAt, null);
  assert.equal(spendesk.firstReportedAt, "2026-10-15T06:20:33Z");
  assert.equal(spendesk.resolutionReportedAt, "2026-10-15T06:47:08Z");
  assert.match(spendesk.summary, /la veille, le 14 octobre/);
  const archive = platformIncidents.find(event => event.id === "welyb-archives-mail-20261016")!;
  assert.equal(archive.scope, "ecosystem_service");
  assert.deepEqual(archive.platformSlugs, []);
  assert.equal(archive.firstObservedAt, "2026-10-14");
  assert.equal(archive.firstReportedAt, null);
  assert.equal(archive.resolutionReportedAt, "2026-10-16");
});

test("avis du 20 octobre : support et historique découvert restent distincts des flux PA", () => {
  for (const id of ["docoon-support-20261019", "sage-help-fr-20261020", "pagero-online-20261009"]) {
    const event = platformIncidents.find(event => event.id === id)!;
    assert.equal(event.scope, "publisher_service");
    assert.equal(event.kind, "availability");
    assert.equal(event.startedAt, null);
  }
  const help = platformIncidents.find(event => event.id === "sage-help-fr-20261020")!;
  assert.equal(help.status, "resolved");
  assert.equal(help.resolutionReportedAt, "2026-10-21T09:36:22Z");
  assert.equal(help.updatedAt, "2026-10-21T09:36:22Z");
  const pagero = platformIncidents.find(event => event.id === "pagero-online-20261009")!;
  assert.equal(pagero.firstObservedAt, "2026-10-20");
  assert.equal(pagero.firstReportedAt, "2026-10-09T11:20:01Z");
  assert.equal(pagero.resolutionReportedAt, "2026-10-09T21:26:34Z");
  assert.ok(!incidentFeeds.some(feed => feed.platformSlugs.includes("pagero")));
});

test("revue du 8 octobre : attribution France, services hors PA et résolution inconnue", () => {
  const invopop = platformIncidents.find(event => event.id === "invopop-documents-20261003")!;
  assert.equal(invopop.scope, "pa");
  assert.match(invopop.limitations, /API et la console sont restées accessibles/);
  const esker = platformIncidents.find(event => event.id === "esker-response-e-20261005")!;
  assert.equal(esker.status, "unknown");
  assert.equal(esker.resolutionReportedAt, null);
  assert.throws(() => validateIncidents([{ ...esker, resolutionReportedAt: "2026-10-08" }]));
  for (const id of ["welyb-ovh-20261007", "welyb-notifications-20261005", "chorus-pro-depot-pdf-20261006"]) {
    const event = platformIncidents.find(event => event.id === id)!;
    assert.equal(event.scope, "ecosystem_service");
    assert.deepEqual(event.platformSlugs, []);
    assert.throws(() => validateIncidents([{ ...event, platformSlugs: ["cecurity"] }]));
  }
  assert.equal(platformIncidents.find(event => event.id === "spendesk-3ds-20261007")!.kind, "availability");
  assert.ok(!platformIncidents.some(event => event.platformSlugs.includes("axonaut")));
  assert.equal(securityReview.findings.find(item => item.platformSlug === "axonaut")!.type, "outside_period");
});
test("chronologies et preuves d’incident invalides sont refusées", () => {
  const event = platformIncidents.find(event => event.id === "spendesk-einvoice-20260904")!;
  for (const change of [{ sourceIds: [] }, { sourceIds: ["inconnu"] }, { kind: "security" }, { platformSlugs: ["introuvable"] }, { firstReportedAt: "2026-09-20T00:00:00Z" }, { updatedAt: "2026-08-01T00:00:00Z" }, { status: "unknown" }, { scope: "all" }]) {
    assert.throws(() => validateIncidents([{ ...event, ...change }]));
  }
  assert.throws(() => validateIncidents([event, event]));
});
const source = watchSources[0];
const item = (link = "https://status.sage.com/incidents/abc123", date = "Tue, 15 Sep 2026 10:00:00 +0000") => `<item><title>Service</title><link>${link}</link><pubDate>${date}</pubDate><description><![CDATA[<p>Update</p>]]></description></item>`;
const rss = (body: string) => `<rss><channel>${body}</channel></rss>`;
const now = Date.parse("2026-09-16T12:00:00Z");
test("Statuspage : les maintenances explicites restent hors des incidents, même avec un titre libre", () => {
  // Reduced entries from the failing GitHub collection of 24 September 2026.
  const schedules = [
    { sourceId: "axway", title: "AMPLIFY FUSION &amp; STUDIO — UPGRADE TO 1.18 (EU Region)", url: "https://status.axway.com/incidents/kj65th1wdrdj", start: "Wed, 07 Oct 2026 17:00:00 +0000", end: "Wed, 07 Oct 2026 19:00:00 +0000" },
    { sourceId: "pitney-bowes", title: "USPS APIs Maintenance", url: "https://status.pitneybowes.com/incidents/wqws4q2vk9cv", start: "Thu, 24 Sep 2026 21:00:00 -0400", end: "Fri, 25 Sep 2026 01:00:00 -0400" },
    // The next day's completed notice uses pubDate for an update after maintenanceEndDate.
    { sourceId: "pitney-bowes", title: "USPS APIs Maintenance", url: "https://status.pitneybowes.com/incidents/wqws4q2vk9cv", start: "Fri, 25 Sep 2026 01:00:15 -0400", end: "Fri, 25 Sep 2026 01:00:00 -0400" },
  ];
  for (const schedule of schedules) {
    const feed = watchSources.find(feed => feed.id === schedule.sourceId)!;
    const maintenance = `<item><title>${schedule.title}</title><link>${schedule.url}</link><pubDate>${schedule.start}</pubDate><maintenanceEndDate>${schedule.end}</maintenanceEndDate><description>Planned upgrade</description></item>`;
    const incident = item(new URL("/incidents/real123", feed.url).href);
    for (const date of ["2026-09-24T11:54:50.173Z", "2026-10-08T12:00:00Z"]) {
      const checkedAt = Date.parse(date);
      const expected = parseWatchSource(feed, rss(incident), checkedAt);
      assert.equal(expected.length, 1);
      assert.deepEqual(parseWatchSource(feed, rss(maintenance), checkedAt), []);
      assert.deepEqual(parseWatchSource(feed, rss(maintenance + incident), checkedAt), expected);
      assert.deepEqual(parseWatchSource(feed, rss(incident + maintenance), checkedAt), expected);
    }
  }
});

test("Statuspage : un incident futur ou une maintenance mal formée restent des erreurs", () => {
  const future = item(undefined, "Wed, 07 Oct 2026 17:00:00 +0000");
  const marked = (end: string) => future.replace("</item>", `<maintenanceEndDate>${end}</maintenanceEndDate></item>`);
  assert.throws(() => parseWatchSource(source, rss(future), now), /Date de flux invalide/);
  for (const end of ["", "not-a-date UTC", "2026-10-07T19:00:00"]) {
    assert.throws(() => parseWatchSource(source, rss(marked(end)), now));
  }
  const valid = marked("Wed, 07 Oct 2026 19:00:00 +0000");
  assert.throws(() => parseWatchSource(source, rss(valid.replace("Wed, 07 Oct 2026 17:00:00 +0000", "not-a-date UTC")), now));
  assert.throws(() => parseWatchSource(source, rss(valid.replace("status.sage.com", "localhost")), now));
  assert.throws(() => parseWatchSource(source, rss(valid.replace("</item>", "<maintenanceEndDate>Wed, 07 Oct 2026 19:00:00 +0000</maintenanceEndDate></item>")), now));
  // A Statuspage-specific field cannot suppress incidents from another provider.
  const other = watchSources.find(feed => feed.id === "weproc")!;
  assert.throws(() => parseWatchSource(other, rss(valid.replace("https://status.sage.com/incidents/abc123", "https://status.weinvoice.fr/incident/123")), now), /Date de flux invalide/);
});

test("Oh Dear conserve les avis distincts ayant le même lien racine", () => {
  const feed = watchSources.find(feed => feed.id === "superpdp")!;
  const opened = item("https://status.superpdp.tech", "2026-09-18T11:32:00+00:00");
  const closed = item("https://status.superpdp.tech", "2026-09-18T14:01:00+00:00").replace("Update", "Resolved");
  const current = Date.parse("2026-09-20T12:00:00Z");
  const notices = parseWatchSource(feed, rss(opened + closed), current);
  assert.equal(notices.length, 2);
  assert.notEqual(notices[0].id, notices[1].id);
  assert.deepEqual(parseWatchSource(feed, rss(closed + opened), current), [...notices].reverse());
  assert.equal(compareCandidates(Object.fromEntries(notices.map((n: { id: string }) => [n.id, n])), notices).length, 0);
  const changed = parseWatchSource(feed, rss(closed.replace("Resolved", "Amended")), current);
  assert.equal(changed[0].id, notices[1].id);
  assert.equal(compareCandidates({ [notices[1].id]: notices[1] }, changed)[0].change, "updated");
  for (const link of ["https://localhost/", "https://status.superpdp.tech.evil.example/", "https://status.superpdp.tech/?next=evil", "https://status.superpdp.tech/#fragment", "https://status.superpdp.tech/admin", "https://user:pass@status.superpdp.tech/"]) assert.throws(() => parseWatchSource(feed, rss(item(link)), current));
  assert.throws(() => parseWatchSource(source, rss(item("https://status.sage.com/")), current));
  assert.throws(() => parseWatchSource(feed, rss(closed + closed.replace("Resolved", "Conflicting")), current));
});

test("Zenfirst reste hors des fiches PA et sa revendication demeure qualifiée dans le RSS et le MCP", () => {
  const event = platformIncidents.find(event => event.id === "zenfirst-claim-20260917")!;
  assert.equal(event.scope, "ecosystem_service");
  assert.equal(event.verification, "reported_claim");
  assert.deepEqual(event.platformSlugs, []);
  assert.equal(event.affectedService, "Zenfirst");
  assert.equal(event.startedAt, null);
  assert.ok(platforms.every(platform => !incidentsForPlatform(platform.slug).incidents.includes(event)));
  const corpus = incidentWatchCorpus();
  assert.equal(corpus.incidents.find(item => item.id === event.id)?.verification, "reported_claim");
  for (const change of [{ platformSlugs: ["cecurity"] }, { affectedService: undefined }, { verification: "primary_notice" }, { status: "resolved" }, { scope: "pa" }]) assert.throws(() => validateIncidents([{ ...event, ...change }]));
  const xml = renderIncidentRss([event]);
  assert.match(xml, /Signalement non confirmé/);
  assert.match(xml, /Service hors annuaire PA/);
  assert.match(xml, /impact sur une PA est non documenté/);
  assert.ok(!xml.includes("<pubDate>"));
});

test("émission Abby annoncée et renouvellement documentaire Pennylane confirmé", () => {
  assert.equal(platforms.find(p => p.slug === "abby")!.sendsInvoices.value, false);
  assert.equal(researchForPlatform("abby").availability.sendsInvoices.value?.stage, "announced");
  assert.equal(platforms.find(p => p.slug === "abby")!.eReporting.value, null);
  assert.equal(researchForPlatform("pennylane").iso27001Scope.value?.validity, "valid");
  assert.equal(platforms.find(p => p.slug === "pennylane")!.iso27001.status, "documented");
  assert.equal(platformIncidents.find(e => e.id === "spendesk-transfers-20260916")!.status, "resolved");
  assert.equal(platformIncidents.find(e => e.id === "tungsten-support-20260916")!.status, "resolved");
  const superpdp = platformIncidents.find(e => e.id === "superpdp-directory-20260918")!;
  assert.equal(superpdp.resolutionReportedAt, "2026-09-18");
  assert.match(superpdp.limitations, /fuseaux différents/);
  assert.equal(incidentFeeds.find(feed => feed.id === "docoon")!.url, "https://docooninvoice.statuspage.io/history.rss");
});

test("collecte bornée, sources autorisées et XML sans entités externes", () => {
  assert.equal(parseWatchSource(source, rss(item()), now).length, 1);
  for (const body of ["<!DOCTYPE rss [<!ENTITY x SYSTEM 'file:///etc/passwd'>]>" + rss(item()), rss(item("http://127.0.0.1/incidents/abc")), rss(item("https://status.sage.com.evil.example/incidents/abc")), rss(item()+item()), rss(item(undefined,"Fri, 18 Sep 2026 10:00:00 +0000")), "<rss>", "x".repeat(FEED_LIMIT+1)]) assert.throws(() => parseWatchSource(source, body, now));
  assert.throws(() => parseWatchSource({ ...source, url: "https://localhost/" }, rss(item()), now));
  assert.equal(parseWatchSource(source, rss(item(undefined,"Sat, 01 Aug 2026 10:00:00 +0000")), now).length, 0);
  assert.throws(() => parseWatchSource(watchSources[2], "<html>Access denied</html>"));
});
test("une mise à jour est détectée sans répéter un avis inchangé", () => {
  const [candidate] = parseWatchSource(source, rss(item()), now);
  assert.equal(compareCandidates({}, [candidate])[0].change, "new");
  assert.equal(compareCandidates({[candidate.id]: candidate}, [candidate]).length, 0);
  assert.equal(compareCandidates({[candidate.id]: {...candidate, fingerprint: "old"}}, [candidate])[0].change, "updated");
});
test("API et MCP présentent incidents, couverture et mêmes sources", () => {
  const result = getResourceByUri("pacheck://corpus/incidents", {revision:"test",builtAt:"2026-09-16"}) as ReturnType<typeof incidentWatchCorpus>;
  assert.equal(result.incidents.length, 204);
  assert.deepEqual(getPlatform("esker")!.incidentWatch.incidents, incidentsForPlatform("esker").incidents);
});

test("Altagem est attribué au service connecté et Faktus reste hors des fiches PA", () => {
  const event = platformIncidents.find(event => event.id === "altagem-claim-20260921")!;
  assert.deepEqual(event.platformSlugs, ["iopole"]);
  assert.equal(event.scope, "connected_service");
  assert.equal(event.affectedService, "Altagem");
  assert.equal(event.verification, "reported_claim");
  assert.equal(event.status, "unknown");
  assert.equal(event.startedAt, null);
  assert.equal(event.resolutionReportedAt, null);
  assert.deepEqual(event.relationship!.sourceIds, ["altagem-iopole-integration-20260923"]);
  assert.match(event.limitations, /impact sur la PA Iopole.*non établi/);
  assert.throws(() => validateIncidents([{ ...event, verification: "primary_notice" }]));
  assert.throws(() => validateIncidents([{ ...event, relationship: undefined }]));
  assert.throws(() => validateIncidents([{ ...event, status: "resolved" }]));
  const xml = renderIncidentRss([event]);
  assert.match(xml, /Signalement non confirmé/);
  assert.match(xml, /impact sur la PA Iopole/);
  assert.deepEqual(getPlatform("iopole")!.incidentWatch.incidents, incidentsForPlatform("iopole").incidents);
  const faktus = platformIncidents.find(event => event.id === "faktus-claim-20260919")!;
  assert.equal(faktus.scope, "ecosystem_service");
  assert.equal(faktus.verification, "reported_claim");
  assert.deepEqual(faktus.platformSlugs, []);
  assert.ok(platforms.every(platform => !incidentsForPlatform(platform.slug).incidents.includes(faktus)));
});

test("le retrait du message Esker conserve la dernière date publiée sans inventer une résolution", () => {
  const event = platformIncidents.find(event => event.id === "esker-french-b2b-20260915")!;
  assert.equal(event.status, "unknown");
  assert.equal(event.resolutionReportedAt, null);
  assert.equal(event.updatedAt, "2026-09-15T12:15:00Z");
  assert.equal(event.checkedAt, "2026-11-16");
});

test("avis initial non daté : observation et résolution restent distinctes pour le service connecté", () => {
  const event = platformIncidents.find(event => event.id === "welyb-jefacture-statuts-20260930")!;
  assert.equal(event.scope, "connected_service");
  assert.deepEqual(event.platformSlugs, ["jefacture"]);
  assert.equal(event.firstObservedAt, "2026-09-30");
  assert.equal(event.firstReportedAt, null);
  assert.equal(event.updatedAt, "2026-10-16");
  assert.equal(event.startedAt, null);
  assert.equal(event.status, "resolved");
  assert.equal(event.resolutionReportedAt, "2026-10-16");
  const xml = renderIncidentRss([event]);
  assert.match(xml, /Première observation par PA Check/);
  assert.ok(!xml.includes("<pubDate>"));
  assert.deepEqual(getPlatform("jefacture")!.incidentWatch.incidents.find(item => item.id === event.id), event);
  for (const change of [{ firstObservedAt: "2026-11-13" }, { firstObservedAt: "2026-09-31" }, { relationship: undefined }]) {
    assert.throws(() => validateIncidents([{ ...event, ...change }]));
  }
});

test("revue du 30 septembre : résolutions sourcées et retraits Esker distincts", () => {
  const spendesk = platformIncidents.find(event => event.id === "spendesk-france-20260922")!;
  assert.equal(spendesk.status, "resolved");
  assert.equal(spendesk.resolutionReportedAt, "2026-09-23T10:34:08Z");
  assert.equal(spendesk.startedAt, null);
  assert.equal(platformIncidents.find(event => event.id === "spendesk-amazon-20260916")!.status, "resolved");
  assert.equal(platformIncidents.find(event => event.id === "welyb-cloture-20260922")!.resolutionReportedAt, "2026-09-24");
  const esker = platformIncidents.find(event => event.id === "esker-documents-j-20260929")!;
  assert.equal(esker.status, "unknown");
  assert.equal(esker.scope, "publisher_service");
  assert.equal(esker.updatedAt, "2026-09-29T21:38:00Z");
  assert.equal(esker.resolutionReportedAt, null);
  assert.ok(!incidentsForPlatform("qonto").incidents.some(event => event.id === "welyb-envois-20260925"));
  assert.equal(incidentWatchCorpus().schemaVersion, "2.2");
});

test("Basware conserve la notification relayée et la reprise belge dans le même avis", () => {
  const { incidents, security } = incidentsForPlatform("basware");
  assert.equal(incidents.length, 1);
  const [event] = incidents;
  assert.ok(event);
  assert.equal(event.id, "basware-securite-20261218");
  assert.equal(event.scope, "publisher_service");
  assert.equal(event.verification, "relayed_notice");
  assert.equal(event.startedAt, "2026-12-18");
  assert.equal(event.firstReportedAt, "2026-12-22");
  assert.equal(event.resolutionReportedAt, null);
  assert.equal(event.status, "investigating");
  assert.deepEqual(event.sourceIds, ["ramirent-basware-20261222", "engie-belgique-basware-20261224"]);
  assert.equal(security.checkedAt, "2026-12-24");
  assert.match(event.limitations, /échanges réglementaires en France restent à établir/);
});

test("iPaidThat : les suites Banque Populaire et BPCE complètent un seul avis", () => {
  const { incidents, security } = incidentsForPlatform("ipaidthat");
  const incident = incidents.find(event => event.id === "ipaidthat-securite-20261225");
  assert.ok(incident);
  assert.equal(incident.kind, "security");
  assert.equal(incident.scope, "pa");
  assert.equal(incident.verification, "relayed_notice");
  assert.equal(incident.startedAt, "2026-12-25");
  assert.equal(incident.firstReportedAt, "2026-12-30");
  assert.equal(incident.updatedAt, "2027-01-01");
  assert.equal(incident.resolutionReportedAt, null);
  assert.equal(incident.affectedService, "Services de facturation électronique Caisse d’Épargne et Banque Populaire");
  assert.deepEqual(incident.sourceIds, [
    "frenchbreaches-ipaidthat-20261230",
    "tomsguide-bpce-ipaidthat-20261231",
    "frenchbreaches-banque-populaire-ipaidthat-20270101",
  ]);
  assert.equal(incidents.filter(event => event.kind === "security").length, 1);
  assert.equal(security.checkedAt, "2027-01-02");
});

test("Sellsy : la suspension annoncée et l’accès aux rapports forment deux avis liés", () => {
  const { incidents } = incidentsForPlatform("sellsy");
  const security = incidents.find(event => event.id === "sellsy-securite-20261230");
  assert.ok(security);
  assert.equal(security.kind, "security");
  assert.equal(security.scope, "publisher_service");
  assert.equal(security.verification, "relayed_notice");
  assert.equal(security.detectedAt, "2026-12-30");
  assert.equal(security.status, "investigating");
  const suspension = incidents.find(event => event.id === "sellsy-suspension-20261231");
  assert.ok(suspension);
  assert.equal(suspension.kind, "availability");
  assert.equal(suspension.scope, "publisher_service");
  assert.equal(suspension.verification, "primary_notice");
  assert.equal(suspension.startedAt, null);
  assert.notEqual(suspension.status, "resolved");
  assert.equal(suspension.resolutionReportedAt, null);
  assert.deepEqual(suspension.sourceIds, ["sellsy-application-maintenance-20270102", "sellsy-public-status-20270102"]);
});

test("Clémentine reste un signalement hors annuaire PA sans attribution à Sellsy", () => {
  const event = platformIncidents.find(item => item.id === "clementine-hameconnage-20270101");
  assert.ok(event);
  assert.equal(event.kind, "security");
  assert.equal(event.scope, "ecosystem_service");
  assert.equal(event.verification, "reported_claim");
  assert.equal(event.status, "unknown");
  assert.deepEqual(event.platformSlugs, []);
  assert.equal(event.firstReportedAt, "2027-01-01");
  assert.equal(event.startedAt, null);
  assert.equal(event.resolutionReportedAt, null);
  assert.equal(incidentsForPlatform("sellsy").incidents.some(item => item.id === event.id), false);
  assert.deepEqual(event.relationship?.sourceIds, ["teamsystem-sellsy-clementine-20250924"]);
});

test("Sovos : la revendication publique ne confirme ni la fuite ni le périmètre français", () => {
  const { incidents, security } = incidentsForPlatform("sovos");
  assert.equal(incidents.length, 1);
  const [event] = incidents;
  assert.ok(event);
  assert.equal(event.id, "sovos-revendication-20270102");
  assert.equal(event.kind, "security");
  assert.equal(event.scope, "publisher_service");
  assert.equal(event.verification, "reported_claim");
  assert.equal(event.status, "unknown");
  assert.equal(event.firstReportedAt, "2027-01-02");
  assert.equal(event.startedAt, null);
  assert.equal(event.resolutionReportedAt, null);
  assert.deepEqual(event.sourceIds, ["frenchbreaches-sovos-20270102", "effinitive-sovos-claim-20270102"]);
  assert.equal(security.checkedAt, "2027-01-02");
});

test("chaque PA a une recherche datée ; collecte et incidents restent distincts", () => {
  assert.equal(incidentResearch.length, 159);
  assert.deepEqual([...incidentResearch.map(item => item.platformSlug)].sort(), platforms.map(item => item.slug).sort());
  assert.equal(incidentFeeds.length, 32);
  assert.equal(incidentWatchCorpus().collection.intervalMinutes, 1440);
  assert.equal(incidentsForPlatform("abby").security.status, "public_search_completed");
  assert.equal(incidentsForPlatform("weproc").incidents.length, 8);
  assert.equal(incidentsForPlatform("spendesk").incidents.filter(event => event.scope === "pa").length, 3);
  assert.equal(platformIncidents.filter(event => event.kind === "security").length, 17);
  assert.ok(incidentWatchCorpus().securityReview.findings.every(finding => ["outside_period", "vulnerability_advisory"].includes(finding.type)));
});

test("les mises à jour Better Stack se regroupent indépendamment de l’ordre du flux", () => {
  const feed = watchSources.find(feed => feed.id === "weproc")!;
  const old = item("https://status.weinvoice.fr/incident/123", "Tue, 01 Sep 2026 09:00:00 +0000");
  const newer = item("https://status.weinvoice.fr/incident/123", "Tue, 01 Sep 2026 10:00:00 +0000").replace("Update", "Resolved");
  const first = parseWatchSource(feed, rss(old + newer), now);
  assert.deepEqual(first, parseWatchSource(feed, rss(newer + old), now));
  assert.equal(first.length, 1);
  assert.match(first[0].content, /Resolved/);
  assert.equal(first[0].publishedAt, "2026-09-01T10:00:00.000Z");
  assert.throws(() => parseWatchSource(feed, rss(newer + newer.replace("Resolved", "Contradictory")), now));
});

test("API JSON : schéma, fenêtre et chronologie vérifiés avant intégration", () => {
  const feed = watchSources.find(feed => feed.id === "myunisoft")!;
  const row = { id: "02da09f4-55ea-4a25-9b80-779a7eef0939", title: "Connexion", start: "2026-09-16T09:00:00Z", end: null, url: "/incident/02da09f4-55ea-4a25-9b80-779a7eef0939/" };
  const [open] = parseWatchSource(feed, JSON.stringify([row]), now);
  const closed = parseWatchSource(feed, JSON.stringify([{ ...row, end: "2026-09-16T10:00:00Z" }]), now);
  assert.equal(compareCandidates({ [open.id]: open }, closed)[0].change, "updated");
  for (const bad of [{ ...row, url: "http://127.0.0.1/" }, { ...row, end: "2026-09-15T10:00:00Z" }, { ...row, id: "wrong" }]) assert.throws(() => parseWatchSource(feed, JSON.stringify([bad]), now));
  const robot = watchSources.find(feed => feed.id === "tiime")!;
  const empty = { status: true, results: [], meta: { count: 0, date_range: { from: "2026-08-17T12:00:00Z", to: "2026-09-16T12:00:00Z" } } };
  assert.deepEqual(parseWatchSource(robot, JSON.stringify(empty), now), []);
  assert.throws(() => parseWatchSource(robot, JSON.stringify({ ...empty, status: false }), now));
  assert.throws(() => parseWatchSource(robot, JSON.stringify(empty), now + 48 * 3600_000));
  assert.throws(() => parseWatchSource({ ...feed, profile: "statuspage" }, rss(item()), now));
});

test("MyUnisoft : une fin de calendrier future reste une borne, sans publication future", () => {
  const feed = watchSources.find(feed => feed.id === "myunisoft")!;
  const collectedAt = Date.parse("2026-10-03T11:46:43Z");
  const row = { id: "fba23613-5912-4c1f-a6f9-28aa0c690859", title: "Problème de connexion", start: "2026-10-02T13:55:55+00:00", end: "2026-10-03T23:59:59+00:00", url: "/incident/fba23613-5912-4c1f-a6f9-28aa0c690859/" };
  const [notice] = parseWatchSource(feed, JSON.stringify([row]), collectedAt);
  assert.equal(notice.publishedAt, "2026-10-02T13:55:55.000Z");
  assert.equal(JSON.parse(notice.content).calendarEnd, "2026-10-03T23:59:59.000Z");
  for (const bad of [
    { ...row, start: "2026-10-04T00:00:00Z" },
    { ...row, end: "2026-10-03T23:59:59" },
    { ...row, end: "not-a-dateZ" },
    { ...row, end: "2026-10-01T23:59:59Z" },
  ]) assert.throws(() => parseWatchSource(feed, JSON.stringify([bad]), collectedAt));
  assert.throws(() => parseWatchSource(feed, JSON.stringify([row, row]), collectedAt), /Identifiant calendrier invalide/);
});

test("CERT-FR fournit une piste de vulnérabilité, et le RSS public échappe le texte", () => {
  const feed = watchSources.find(feed => feed.id === "cert-fr")!;
  const notice = parseWatchSource(feed, rss(item("https://www.cert.ssi.gouv.fr/avis/CERTFR-2026-AVI-1134/")), now);
  assert.equal(notice.length, 1);
  assert.equal(feed.url, "https://cert.cyber.gouv.fr/feed/");
  assert.equal(parseWatchSource(feed, rss(item("https://cert.cyber.gouv.fr/avis/CERTFR-2026-AVI-1134/")), now).length, 1);
  assert.equal(parseWatchSource(feed, rss(item("https://www.cert.cyber.gouv.fr/avis/CERTFR-2026-AVI-1134/")), now).length, 1);
  for (const origin of ["http://cert.cyber.gouv.fr", "https://cert.cyber.gouv.fr.evil.example", "https://localhost", "https://cert.ssi.gouv.fr"]) {
    assert.throws(() => parseWatchSource(feed, rss(item(`${origin}/avis/CERTFR-2026-AVI-1134/`)), now));
  }
  assert.throws(() => parseWatchSource(feed, rss(item("https://www.cert.ssi.gouv.fr/../api/secrets")), now));
  const xml = renderIncidentRss([{ ...platformIncidents[0]!, title: '<script>x</script> & "test"', summary: 'Texte ]]> & fin' }]);
  new SaxesParser().write(xml).close();
  assert.ok(!xml.includes("<script>"));
  assert.match(xml, /&lt;script&gt;/);
});
test("Cachet : la page publique conserve les identifiants et refuse un historique incomplet", () => {
  const source = watchSources.find(source => source.id === "veryswing")!;
  const body = '<div class="section-timeline"><div class="panel panel-message incident"><strong>Réplication perturbée</strong><a href="https://status.veryswing.com/incidents/201" class="links"><abbr data-timeago="2026-10-29T11:09:28+01:00"></abbr></a><div class="panel-body markdown-body"><p>Réplication relancée, enquête en cours.</p></div></div></div>';
  const rows = parseWatchSource(source, body, Date.parse("2026-11-01T12:00:00Z"));
  assert.equal(rows[0].id, "veryswing-201");
  assert.equal(rows[0].publishedAt, "2026-10-29T10:09:28.000Z");
  assert.match(rows[0].content, /enquête en cours/);
  for (const changed of [body.replace("status.veryswing.com/incidents", "evil.example/incidents"), body.replace("2026-10-29T11:09:28+01:00", "2026-10-29T11:09:28"), body.replace('<div class="panel-body markdown-body">', '<div class="changed">'), body.replace('class="section-timeline"', 'class="changed"')]) {
    assert.throws(() => parseWatchSource(source, changed, Date.parse("2026-11-01T12:00:00Z")));
  }
  assert.throws(() => parseWatchSource(source, '<div class="section-timeline"></div>'));
});
test("relevé du 23 septembre : contact Shine actualisé et aucune admission déduite d’une disparition", async () => {
  const prior = JSON.parse(await readFile(new URL("../docs/archives/official-directory-2026-09-14.json",import.meta.url),"utf8"));
  const september = JSON.parse(await readFile(new URL("../docs/archives/official-directory-2026-09-23.json",import.meta.url),"utf8"));
  assert.equal(september.approved.length, prior.approved.length);
  assert.equal(september.pending.length, 14);
  assert.deepEqual(prior.pending.filter((entry: {name:string}) => !september.pending.some((item: {name:string}) => item.name === entry.name)).map((entry:{name:string})=>entry.name).sort(),["NUMERIA","WAKASTELLAR"]);
  assert.equal(september.approved.find((item: {name:string}) => item.name === "DOKAPI")!.contact,"support_pa@dokapi.io");
  assert.equal(september.sourcePageUpdatedAt,"2026-09-22");
  assert.equal(september.snapshotDate,"2026-09-23");
  assert.equal(september.approved.find((item: {name:string}) => item.name === "Shine")!.contact,"pa@shine.co");
});
test("Sellsy non disponible en e-reporting, Abby API payante, portabilité Qonto distincte de l’export", () => {
  const sellsy = platforms.find(platform => platform.slug === "sellsy")!;
  assert.equal(sellsy.eReporting.value,false);
  assert.equal(researchForPlatform("sellsy").availability.eReporting.value?.stage,"announced");
  assert.equal(matchPlatform(sellsy,{size:"tpe",monthlyInvoices:10,freeOnly:false,noBankAccount:false,needsAccountantAccess:false,needsApi:false,needsInternationalReporting:true}).eligible,false);
  assert.equal(platforms.find(platform => platform.slug === "abby")!.publicApi.value?.includedInFree,false);
  assert.equal(researchForPlatform("qonto").exitTerms.value,null);
  assert.match(researchForPlatform("qonto").terminationTerms.value!,/après confirmation/);
});

test("maintenances exclues et retrait d’un avis Esker soumis à revue", () => {
  assert.equal(parseWatchSource(source, rss(item(undefined,"Fri, 18 Sep 2026 10:00:00 +0000").replace("Service", "Scheduled Maintenance")), now).length, 0);
  assert.equal(parseWatchSource(source, rss(item().replace("Service", "Unexpected outage after maintenance")), now).length, 1);
  const shell = '<div class="tower_detail" id="detail_tower_G"><h3>Service availability</h3>';
  const empty = parseWatchSource(watchSources[2], shell+'<div class="status_container"></div>');
  assert.equal(empty[0].noticeVisible,false);
  const active = parseWatchSource(watchSources[2], shell+"<div class='message message_ProductionIncident_orange'><p>Incident</p></div>"+'<div class="status_container"></div>');
  const changes = compareCandidates({[active[0].id]:active[0]},empty);
  assert.equal(changes.length,1);
  assert.match(changes[0].content,/ne prouve pas une résolution/);
});
