import { incidentWatchCorpus } from "../src/data/incident-watch.ts";
import officialDirectory from "../src/data/official-directory.json" with { type: "json" };
import corpusSelectionData from "../src/data/corpus-selection.json" with { type: "json" };
import sourcesData from "../src/data/sources.json" with { type: "json" };
import { platforms } from "../src/data/platforms.ts";
import { platformUpdates } from "../src/data/platform-updates.ts";
import { collectJourneySourceIds, journeyProfiles } from "../src/data/journey-profiles.ts";
import { directRoutingOptions, directRoutingSourceIds } from "../src/data/direct-routing-options.ts";
import { practicalQuestions, practicalQuestionSourceIds } from "../src/data/practical-questions.ts";
import { collectResearchSourceIds, platformResearchProfiles } from "../src/data/platform-research.ts";
import { publicSiteObservations, TRACKER_OBSERVATION_SOURCE_IDS } from "../src/data/public-site-observations.ts";
import { PASSPORT_CHECKED_AT, passportRoutes, passportRouteSourceIds } from "../src/data/passport-routes.ts";
import { INVOICE_RULESET_CHECKED_AT, invoiceVerifierSourceIds } from "../src/lib/invoice-verifier.ts";
import { passportRoutesSchema, platformResearchProfilesSchema, platformsSchema, publicSiteObservationsSchema, sourcesSchema } from "../src/data/schema.ts";
import { z } from "zod";

const corpusSelectionSchema = z.object({
  selectedAt: z.iso.date(),
  audience: z.string().min(1),
  method: z.array(z.string().min(1)).min(3),
  selected: z.array(z.object({
    slug: z.string().regex(/^[a-z0-9-]+$/),
    segment: z.enum(["cabinet-et-erp", "tpe-pme", "eti-et-grands-comptes", "non-documente"]),
    reach: z.string().min(1),
    reachSourceIds: z.array(z.string().min(1)).min(1),
    reason: z.string().min(1),
  })).length(159),
  replaced: z.array(z.object({
    slug: z.string().regex(/^[a-z0-9-]+$/),
    reason: z.string().min(1),
  })),
});

const checkedPlatforms = platformsSchema.parse(platforms);
const checkedSources = sourcesSchema.parse(sourcesData);
const checkedSelection = corpusSelectionSchema.parse(corpusSelectionData);
const checkedPassportRoutes = passportRoutesSchema.parse(passportRoutes);
const checkedResearchProfiles = platformResearchProfilesSchema.parse(platformResearchProfiles);
const checkedSiteObservations = publicSiteObservationsSchema.parse(publicSiteObservations);
const sourceIds = new Set(checkedSources.map((source) => source.id));
if (sourceIds.size !== checkedSources.length) throw new Error("Un identifiant de source est dupliqué");
const sourcesById = new Map(checkedSources.map((source) => [source.id, source]));
const officialPlatformSourceIds = new Set(["dgfip-list-2026-09-10", "dgfip-list-20261014", "dgfip-list-20261101", "dgfip-list-20261112", "dgfip-list-20261116", "dgfip-list-20261118", "dgfip-list-20261124", "dgfip-list-20261209"]);
const hasOfficialPlatformSource = (sourceIds: readonly string[]) => sourceIds.some((sourceId) =>
  officialPlatformSourceIds.has(sourceId) && sourcesById.get(sourceId)?.type === "official-list",
);
const slugs = new Set<string>();
const officialNames = new Set<string>();
const approvedByName = new Map(officialDirectory.approved.map((entry) => [entry.name, entry]));
const referencedSourceIds = new Set(["aife-calendar-2026"]);
const coreFields = ["sendsInvoices", "receivesInvoices", "eReporting"] as const;

for (const sourceId of invoiceVerifierSourceIds) {
  const source = sourcesById.get(sourceId);
  if (!source) throw new Error(`Source du vérificateur de facture inconnue : ${sourceId}`);
  if (source.accessedAt > INVOICE_RULESET_CHECKED_AT) {
    throw new Error(`La source ${sourceId} est postérieure aux règles du vérificateur de facture`);
  }
  referencedSourceIds.add(sourceId);
}

for (const option of directRoutingOptions) {
  if (!approvedByName.has(option.officialName)) {
    throw new Error(`${option.name} est absent de la liste DGFiP approuvée`);
  }
}
for (const sourceId of directRoutingSourceIds) {
  if (!sourceIds.has(sourceId)) throw new Error(`Source du routage direct inconnue : ${sourceId}`);
  referencedSourceIds.add(sourceId);
}

const passportSlugs = new Set<string>();
for (const route of checkedPassportRoutes) {
  if (passportSlugs.has(route.slug)) throw new Error(`Route Passeport dupliquée : ${route.slug}`);
  passportSlugs.add(route.slug);
  if (!approvedByName.has(route.officialName)) {
    throw new Error(`${route.name} est absent de la liste DGFiP approuvée`);
  }
  if (route.checkedAt > PASSPORT_CHECKED_AT) {
    throw new Error(`${route.name} : date de contrôle incohérente avec la version du Passeport`);
  }
  for (const sourceId of [...route.facts.flatMap((fact) => fact.sourceIds), ...route.cost.sourceIds]) {
    const source = sourcesById.get(sourceId);
    if (!source || source.accessedAt > route.checkedAt) {
      throw new Error(`${route.name} : source absente ou postérieure à la revue de cette route`);
    }
  }
  const factIds = new Set(route.facts.map((fact) => fact.id));
  if (factIds.size !== route.facts.length) throw new Error(`${route.name} : fait Passeport dupliqué`);
  for (const fact of route.facts) {
    if (fact.state === "not_published" && fact.sourceIds.length !== 0) {
      throw new Error(`${route.name} : une information non publiée ne doit pas citer une source trompeuse`);
    }
    if (fact.state !== "not_published" && fact.sourceIds.length === 0) {
      throw new Error(`${route.name} : une affirmation documentée ou à confirmer doit citer sa source`);
    }
  }
}
for (const sourceId of passportRouteSourceIds) {
  const source = sourcesById.get(sourceId);
  if (!source) throw new Error(`Source du Passeport inconnue : ${sourceId}`);
  if (source.accessedAt > PASSPORT_CHECKED_AT) {
    throw new Error(`La source Passeport ${sourceId} est postérieure à la version publiée`);
  }
  referencedSourceIds.add(sourceId);
}

for (const platform of checkedPlatforms) {
  if (slugs.has(platform.slug)) throw new Error(`Slug dupliqué : ${platform.slug}`);
  slugs.add(platform.slug);
  if (officialNames.has(platform.officialName)) throw new Error(`Entrée DGFiP enrichie plusieurs fois : ${platform.officialName}`);
  officialNames.add(platform.officialName);
  const officialEntry = approvedByName.get(platform.officialName);
  if (!officialEntry) {
    throw new Error(`${platform.displayName} absent de la liste DGFiP approuvée : ${platform.officialName}`);
  }
  if (platform.officialStatus.status !== "official" || platform.officialStatus.sourceIds.length === 0) {
    throw new Error(`${platform.displayName} : le statut PA doit être relié à une preuve officielle`);
  }
  if (!hasOfficialPlatformSource(platform.officialStatus.sourceIds)) {
    throw new Error(`${platform.displayName} : la preuve du statut PA doit inclure la liste DGFiP`);
  }
  if (platform.registeredAt.status !== "official" || !hasOfficialPlatformSource(platform.registeredAt.sourceIds)) {
    throw new Error(`${platform.displayName} : la date d'immatriculation doit provenir de la liste DGFiP`);
  }
  if (platform.registeredAt.value !== officialEntry.registeredAt) {
    throw new Error(`${platform.displayName} : date d'immatriculation incohérente avec la liste DGFiP`);
  }

  for (const fieldName of coreFields) {
    const evidence = platform[fieldName];
    if (evidence.value === true && !((evidence.status === "official" || evidence.status === "documented") && evidence.sourceIds.length > 0)) {
      throw new Error(`${platform.displayName} : ${fieldName} ne peut pas être positif sans preuve forte`);
    }
  }

  for (const field of Object.values(platform)) {
    if (!field || typeof field !== "object" || !("sourceIds" in field)) continue;
    const evidence = field as { value: unknown; status: string; sourceIds: string[]; checkedAt: string };
    if (evidence.value === null && (evidence.status !== "non_documented" || evidence.sourceIds.length !== 0)) {
      throw new Error(`${platform.displayName} : une inconnue doit rester non documentée et sans source trompeuse`);
    }
    if (evidence.value !== null && evidence.status === "non_documented") {
      throw new Error(`${platform.displayName} : une valeur ne peut pas être marquée non documentée`);
    }
    for (const sourceId of field.sourceIds as string[]) {
      if (!sourceIds.has(sourceId)) throw new Error(`Source inconnue ${sourceId} dans ${platform.slug}`);
      referencedSourceIds.add(sourceId);
      const source = sourcesById.get(sourceId);
      if (source && source.accessedAt > evidence.checkedAt) {
        throw new Error(`${platform.displayName} : ${sourceId} a été consultée après la date de contrôle de la preuve`);
      }
    }
  }
}
for (const entry of officialDirectory.approved) {
  if (!officialNames.has(entry.name)) throw new Error(`Plateforme approuvée sans fiche enrichie : ${entry.name}`);
}

const researchSlugs = new Set<string>();
for (const profile of checkedResearchProfiles) {
  if (researchSlugs.has(profile.platformSlug)) throw new Error(`Recherche dupliquée : ${profile.platformSlug}`);
  researchSlugs.add(profile.platformSlug);
  if (!slugs.has(profile.platformSlug)) throw new Error(`Recherche liée à une fiche absente : ${profile.platformSlug}`);
  const evidenceValues = [
    ...Object.values(profile.availability),
    profile.directImport,
    profile.overagePricing,
    profile.exitTerms,
    profile.terminationTerms,
    profile.hostingProviders,
    profile.declaredSubprocessors,
    profile.iso27001Scope,
  ];
  for (const evidence of evidenceValues) {
    if (evidence.value === null && (evidence.status !== "non_documented" || evidence.sourceIds.length !== 0)) {
      throw new Error(`${profile.platformSlug} : une recherche inconnue doit rester sans source`);
    }
    if (evidence.value !== null && evidence.status === "non_documented") {
      throw new Error(`${profile.platformSlug} : une recherche publiée ne peut pas être non documentée`);
    }
  }
  for (const sourceId of collectResearchSourceIds(profile)) {
    const source = sourcesById.get(sourceId);
    if (!source) throw new Error(`Source de recherche inconnue ${sourceId} pour ${profile.platformSlug}`);
    const dates = evidenceValues.filter((evidence) => evidence.sourceIds.includes(sourceId)).map((evidence) => evidence.checkedAt);
    if (dates.some((checkedAt) => source.accessedAt > checkedAt)) {
      throw new Error(`${profile.platformSlug} : ${sourceId} est postérieure à la recherche publiée`);
    }
    referencedSourceIds.add(sourceId);
  }
}
if (researchSlugs.size !== slugs.size) throw new Error(`Couverture de recherche incomplète : ${researchSlugs.size}/${slugs.size}`);

const observationSlugs = new Set<string>();
for (const observation of checkedSiteObservations) {
  if (observationSlugs.has(observation.platformSlug)) throw new Error(`Observation dupliquée : ${observation.platformSlug}`);
  observationSlugs.add(observation.platformSlug);
  if (!slugs.has(observation.platformSlug)) throw new Error(`Observation liée à une fiche absente : ${observation.platformSlug}`);
  if (observation.status === "observed") {
    if (!observation.scanUrl || !observation.finalUrl || !observation.checkedAt) {
      throw new Error(`${observation.platformSlug} : une observation publiée doit être datée et reliée à ses URL`);
    }
    if (new Set(observation.thirdPartyDomains).size !== observation.thirdPartyDomains.length) {
      throw new Error(`${observation.platformSlug} : domaine tiers dupliqué`);
    }
    for (const tracker of observation.trackers) {
      if (!observation.thirdPartyDomains.includes(tracker.domain)) {
        throw new Error(`${observation.platformSlug} : le domaine classé ${tracker.domain} n'a pas été observé`);
      }
      if (tracker.categories.length === 0) throw new Error(`${observation.platformSlug} : classement vide pour ${tracker.domain}`);
    }
  } else if (observation.status === "not_scanned") {
    if (observation.scanUrl !== null || observation.finalUrl !== null || observation.checkedAt !== null || observation.trackers.length || observation.thirdPartyDomains.length) {
      throw new Error(`${observation.platformSlug} : une observation non réalisée ne doit publier aucun résultat`);
    }
  }
}
if (observationSlugs.size !== slugs.size) throw new Error(`Couverture d'observation incomplète : ${observationSlugs.size}/${slugs.size}`);
for (const sourceId of TRACKER_OBSERVATION_SOURCE_IDS) {
  if (!sourceIds.has(sourceId)) throw new Error(`Source de méthode d'observation inconnue : ${sourceId}`);
  referencedSourceIds.add(sourceId);
}

const selectedSlugs = new Set<string>();
for (const selected of checkedSelection.selected) {
  if (selectedSlugs.has(selected.slug)) throw new Error(`Sélection dupliquée : ${selected.slug}`);
  selectedSlugs.add(selected.slug);
  if (!slugs.has(selected.slug)) throw new Error(`La sélection référence une fiche absente : ${selected.slug}`);
  for (const sourceId of selected.reachSourceIds) {
    if (!sourceIds.has(sourceId)) throw new Error(`Source de portée inconnue ${sourceId} pour ${selected.slug}`);
    referencedSourceIds.add(sourceId);
  }
}
for (const slug of slugs) {
  if (!selectedSlugs.has(slug)) throw new Error(`La fiche ${slug} est absente de la méthode de sélection`);
}

for (const route of checkedPassportRoutes) {
  if (route.profileHref !== null && !slugs.has(route.slug)) {
    throw new Error(`${route.name} : la fiche liée n'existe pas dans le corpus`);
  }
}

const journeyIds = new Set<string>();
const journeyAliases = new Set<string>();
const journeySlugs = new Set<string>();
for (const profile of journeyProfiles) {
  if (journeyIds.has(profile.id)) throw new Error(`Parcours dupliqué : ${profile.id}`);
  journeyIds.add(profile.id);
  if (!slugs.has(profile.platformSlug)) throw new Error(`Le parcours ${profile.id} référence une fiche absente : ${profile.platformSlug}`);
  if (journeySlugs.has(profile.platformSlug)) throw new Error(`Plusieurs parcours couvrent la même fiche : ${profile.platformSlug}`);
  journeySlugs.add(profile.platformSlug);
  for (const alias of profile.aliases) {
    const normalizedAlias = alias.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr").replace(/[^a-z0-9]+/g, " ").trim();
    if (journeyAliases.has(normalizedAlias)) throw new Error(`Alias de parcours dupliqué : ${alias}`);
    journeyAliases.add(normalizedAlias);
  }
  for (const [audience, cost] of Object.entries(profile.costByAudience)) {
    if (cost.baseMonthlyFrom !== null && cost.baseMonthlyFrom < 0) throw new Error(`${profile.id} : coût négatif pour ${audience}`);
    if (cost.paMonthlySurcharge !== null && cost.paMonthlySurcharge < 0) throw new Error(`${profile.id} : surcoût PA négatif pour ${audience}`);
  }
  for (const sourceId of collectJourneySourceIds(profile)) {
    if (!sourceIds.has(sourceId)) throw new Error(`Source de parcours inconnue ${sourceId} pour ${profile.id}`);
    referencedSourceIds.add(sourceId);
    const source = sourcesById.get(sourceId);
    if (source && source.accessedAt > profile.checkedAt) {
      throw new Error(`${profile.id} : ${sourceId} a été consultée après la date de contrôle du parcours`);
    }
  }
}
if (journeySlugs.size !== checkedPlatforms.length) {
  throw new Error(`Chaque fiche doit avoir un parcours détaillé : ${journeySlugs.size}/${checkedPlatforms.length}`);
}

if (practicalQuestions.length !== 25) {
  throw new Error(`La bibliothèque doit contenir exactement 25 questions : ${practicalQuestions.length}`);
}
const questionSlugs = new Set<string>();
for (const question of practicalQuestions) {
  if (questionSlugs.has(question.slug)) throw new Error(`Question pratique dupliquée : ${question.slug}`);
  questionSlugs.add(question.slug);
  if (!question.nextAction.href.startsWith("/")) throw new Error(`${question.slug} : la prochaine action doit rester interne`);
  if (question.recommendations.length < 3) throw new Error(`${question.slug} : au moins trois éléments doivent rendre la réponse exploitable`);
  if (question.checks.length !== 4) throw new Error(`${question.slug} : quatre contrôles sont attendus`);
  for (const recommendation of question.recommendations) {
    if (recommendation.platformSlug !== null && !slugs.has(recommendation.platformSlug)) {
      throw new Error(`${question.slug} : fiche inconnue ${recommendation.platformSlug}`);
    }
    if (recommendation.href !== null && !recommendation.href.startsWith("/")) {
      throw new Error(`${question.slug} : lien de recommandation externe inattendu`);
    }
  }
}
for (const sourceId of practicalQuestionSourceIds) {
  const source = sourcesById.get(sourceId);
  if (!source) throw new Error(`Source de question pratique inconnue : ${sourceId}`);
  const latestQuestionDate = practicalQuestions
    .filter((question) => question.sourceIds.some((candidate) => candidate === sourceId) || question.recommendations.some((recommendation) => recommendation.sourceIds.some((candidate) => candidate === sourceId)))
    .map((question) => question.checkedAt)
    .sort()
    .at(-1);
  if (latestQuestionDate && source.accessedAt > latestQuestionDate) {
    throw new Error(`La source ${sourceId} est postérieure à la question pratique associée`);
  }
  referencedSourceIds.add(sourceId);
}

referencedSourceIds.add("dgfip-list-2026-09-16");
referencedSourceIds.add("dgfip-list-20260923");
referencedSourceIds.add("dgfip-list-20260930");
referencedSourceIds.add("dgfip-list-20261002");
referencedSourceIds.add("dgfip-list-20261004");
referencedSourceIds.add("dgfip-list-20261008");
referencedSourceIds.add("dgfip-list-20261010");
referencedSourceIds.add("dgfip-list-20261014");
for (const source of incidentWatchCorpus().sources) referencedSourceIds.add(source.id);
for (const update of platformUpdates) {
  for (const sourceId of update.sourceIds) {
    if (!sourceIds.has(sourceId)) throw new Error(`Source de changement inconnue : ${sourceId}`);
    referencedSourceIds.add(sourceId);
  }
}

for (const source of checkedSources) {
  if (!referencedSourceIds.has(source.id)) throw new Error(`Source orpheline non liée au corpus : ${source.id}`);
}

if (officialDirectory.approved.length !== 159) {
  throw new Error(`La liste approuvée doit contenir 159 opérateurs, reçu ${officialDirectory.approved.length}`);
}
if (officialDirectory.pending.length !== 5) {
  throw new Error(`La liste en attente doit contenir 5 opérateurs, reçu ${officialDirectory.pending.length}`);
}

console.log(`Données valides : ${checkedPlatforms.length} fiches sélectionnées, ${checkedSources.length} sources liées, ${checkedPassportRoutes.length} routes Passeport, ${officialDirectory.approved.length} PA approuvées, ${officialDirectory.pending.length} en attente.`);
