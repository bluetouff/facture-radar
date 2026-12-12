import { platforms } from "./platforms.ts";
import type {
  CapabilityAvailability,
  DirectImportDetail,
  Evidence,
  ExitTerms,
  Iso27001ScopeDetail,
  PlatformResearchProfile,
} from "./types.ts";

export const PLATFORM_RESEARCH_CHECKED_AT = "2026-08-27";

const documented = <T>(value: T, sourceIds: string[], note?: string, checkedAt = PLATFORM_RESEARCH_CHECKED_AT): Evidence<T> => ({
  value,
  status: "documented",
  sourceIds,
  checkedAt,
  note,
});

const declared = <T>(value: T, sourceIds: string[], note?: string, checkedAt = PLATFORM_RESEARCH_CHECKED_AT): Evidence<T> => ({
  value,
  status: "declared",
  sourceIds,
  checkedAt,
  note,
});

const unknown = <T>(note: string): Evidence<T> => ({
  value: null,
  status: "non_documented",
  sourceIds: [],
  checkedAt: PLATFORM_RESEARCH_CHECKED_AT,
  note,
});

const available = (scope: string, sourceIds: string[], note?: string): Evidence<CapabilityAvailability> =>
  documented({ stage: "available", scope }, sourceIds, note);

type ResearchOverride = Partial<Omit<PlatformResearchProfile, "platformSlug" | "availability">> & {
  availability?: Partial<PlatformResearchProfile["availability"]>;
};

const researchOverrides: Readonly<Record<string, ResearchOverride>> = {
  digipharmacie: { overagePricing: documented("CGV : 500 factures par mois incluses ; 0,07 € HT par facture supplémentaire. Le prix de base dépend de la formule souscrite.", ["digipharmacie-cgv-20261101"], "Tarif par client pharmacien, sans simulation de consommation ou de coût total au-delà du forfait.", "2026-11-01") },
  qweeby: { availability: { eReporting: { value: {stage: "announced", scope: "Plans PA Référence et PA Intégral"}, status: "declared", sourceIds: ["qweeby-offers-20261101"], checkedAt: "2026-11-01", note: "La page décrit la prestation dans ces plans ; activation opérationnelle et cas disponibles restent à confirmer." } } },
  arratech: {
    hostingProviders: declared(["Amazon Web Services", "GCP S3NS"], ["arratech-tech-20261101"], "Le dossier technique décrit AWS à Francfort par défaut et un module GCP S3NS pour la France. L’éditeur fixe la région lors de l’entrée du client. Le contrat doit identifier le déploiement et le service qualifié effectivement utilisés.", "2026-11-01"),
  },
  effinum: {
    directImport: documented<DirectImportDetail>({ acceptsThirdPartyFile: true, formats: ["XML"], preservesEmbeddedXml: null, requiresReentry: null }, ["effinum-guide-20261101"], "Le guide régional décrit l’import manuel de factures XML produites par un autre logiciel, puis leur suivi dans Fichiers importés. Factur-X, conservation d’un XML embarqué et ressaisie éventuelle restent à confirmer. Le guide distingue cette procédure du dépôt des achats papier via Cerfrance Connect.", "2026-11-01"),
  },
  cyclope: {
    exitTerms: documented<ExitTerms>({
      bulkExport: true,
      formats: ["Factur-X", "CII/XML", "PDF"],
      postTerminationAccess: "En cas de changement de PA, accès conservé pendant les 60 jours suivant la demande de migration ; service minimal jusqu’à migration complète.",
      fees: "Exports de base annoncés gratuits ; assistance à la migration facturable selon l’annexe.",
    }, ["cyclope-contract-20261101"], "L’article 4.5 prévoit l’intégralité des données et une restitution sous 60 jours. Ces CGU désignent INFORMATEX comme concédant et le portail Gallo. Elles décrivent une offre distribuée ; leur application à un autre contrat doit être confirmée.", "2026-11-01"),
    terminationTerms: documented("Les CGU INFORMATEX prévoient 12 mois initiaux, reconduction annuelle et résiliation à l’échéance par lettre recommandée avec avis de réception, au moins deux mois avant le terme.", ["cyclope-contract-20261101"], "Articles 3 et 8 des CGU publiées pour le portail Gallo. Conditions à rapprocher de l’annexe et du distributeur retenus ; la durée n’est pas généralisée aux autres offres Cyclope.", "2026-11-01"),
  },
  factureapp: {
    hostingProviders: declared(["OVHcloud"], ["factureapp-privacy-20261101"], "La politique v1.0 du 5 janvier 2026 nomme OVHcloud en France. Le service d’hébergement exact et la qualification SecNumCloud annoncée restent à vérifier sur le contrat et la référence ANSSI correspondante.", "2026-11-01"),
    declaredSubprocessors: declared(["CENET SA", "OVHcloud", "Pipedrive", "Zendesk"], ["factureapp-privacy-20261101"], "Les pages 7 à 9 nomment CENET SA en Colombie pour le développement et l’administration technique, OVHcloud pour l’hébergement français, Pipedrive pour le CRM et Zendesk pour l’assistance. L’éditeur déclare que CENET ne détient pas les clés de déchiffrement et que les données restent physiquement en France. Ces déclarations et les garanties d’accès doivent être confrontées au contrat applicable.", "2026-11-01"),
  },
  macompta: {
    overagePricing: {"value": "Première année gratuite ; ensuite jusqu’à 20 factures par mois sans abonnement Comptabilité/Facturation, ou 250 avec cet abonnement. Tarif au-delà des seuils non publié dans cette FAQ.", "status": "documented", "sourceIds": ["macompta-faq-pricing-20261101"], "checkedAt": "2026-11-01", "note": "Article du 17 septembre découvert lors de la revue du 1er novembre. Les plafonds durables restent distincts de la gratuité initiale."},
  },
  weproc: {
    overagePricing: {"value": "PA Interface : Pro 29 € HT/mois jusqu’à 250 documents ; Business : 39 € HT/mois jusqu’à 500. Au-delà : sur devis. PA Connect : 200 € HT/mois plus un tarif au document et une vérification de 2 € HT par compte.", "status": "documented", "sourceIds": ["weinvoice-pricing-20261101"], "checkedAt": "2026-11-01", "note": "La page est non datée ; il s’agit d’un complément découvert aujourd’hui."},
    exitTerms: {"value": {"bulkExport": true, "formats": ["CSV", "XML EN 16931"], "postTerminationAccess": "Export et consultation annoncés après résiliation ; archivage annoncé pendant 10 ans.", "fees": "Export consolidé annoncé sans frais sur la page sécurité."}, "status": "documented", "sourceIds": ["weinvoice-pricing-20261101", "weinvoice-security-20261101"], "checkedAt": "2026-11-01", "note": "Ces modalités sont décrites publiquement par l’éditeur ; inventaire technique, délai et procédure de remise à confirmer."},
    hostingProviders: {"value": ["Outscale"], "status": "declared", "sourceIds": ["weinvoice-security-20261101"], "checkedAt": "2026-11-01", "note": "Hébergement déclaré ; contrat et périmètre de qualification à confirmer."},
    terminationTerms: {"value": "Abonnement mensuel résiliable à tout moment, sans pénalité annoncée.", "status": "documented", "sourceIds": ["weinvoice-pricing-20261101"], "checkedAt": "2026-11-01", "note": "Selon la FAQ publique ; contrat souscrit à vérifier."},
    iso27001Scope: {"value": {"evidenceKind": "scope_statement", "legalEntity": "Weproc", "standard": "ISO/IEC 27001:2022", "certificateNumber": null, "certificationBody": "Certi-Trust", "validFrom": null, "validUntil": null, "statementOfApplicability": null, "scopeText": "Système de management de la sécurité de l’information, selon la déclaration publique de Weproc.", "platformRelation": "organization_only", "validity": "not_published"}, "status": "declared", "sourceIds": ["weinvoice-security-20261101"], "checkedAt": "2026-11-01", "note": "Aucun certificat téléchargeable ni dates de validité sur la page ; la déclaration ne vérifie pas le périmètre exact de la PA."},
  },
  billit: {"terminationTerms":{"value":"Billit annonce de nouvelles conditions applicables le 30 novembre 2026 : renouvellement pour la durée choisie et résiliation au moins un jour avant la fin de période via Paramètres > Abonnement. Le refus des nouvelles conditions est annoncé possible jusqu’au 29 novembre inclus.","status":"documented","sourceIds":["billit-terms-update-20261101"],"checkedAt":"2026-11-01","note":"Au contrôle du 1 novembre, cette date d’entrée en vigueur est future ; ne pas présenter ces modalités comme déjà applicables à tous les contrats. La notice annonce aussi une assistance au transfert/changement de prestataire, sans détailler dans cette page le format d’export ou les frais."}},
  generix: {
    exitTerms: documented<ExitTerms>({
      bulkExport: null,
      formats: [],
      postTerminationAccess: "Accès aux archives proposé en option payante après résiliation, selon l’annexe publique GIS.",
      fees: "Restitution numérique facturée ; assistance supplémentaire au temps passé. Conditions du contrat signé à vérifier.",
    }, ["generix-contract-20261010"], "L’annexe prévoit une restitution des factures sur support numérique dans un format documenté et un accès optionnel aux archives. Le document ne précise pas sa date d’applicabilité ; délai, format exact de restitution et tarif applicable au dossier restent à confirmer.", "2026-10-10"),
  },
  abby: {
    availability: {
      sendsInvoices: documented({ stage: "announced", scope: "Émission électronique depuis Abby" }, ["abby-emission-20260920"], "L’aide annonce septembre 2027 et précise que la fonction reste indisponible lors de la consultation.", "2026-10-02"),
      receivesInvoices: available("Offre de facturation électronique Abby", ["abby-electronic-invoicing-2026"]),
      eReporting: declared({ stage: "announced", scope: "Offre de facturation électronique Abby" }, ["abby-electronic-invoicing-2026"], "La documentation commerciale annonce le service. Sa disponibilité en production au 20 septembre reste à confirmer séparément de l’émission.", "2026-09-20"),
    },
    exitTerms: documented<ExitTerms>({ bulkExport: null, formats: ["PDF", "CSV", "Excel"], postTerminationAccess: null, fees: null }, ["abby-export-2026-09"], "Exports par type de document. Historique au-delà de 90 jours réservé à Pro/Business. La conservation du XML des factures et l’accès après clôture ne sont pas établis.", "2026-09-16"),
    terminationTerms: documented("Offre Basique annoncée gratuite et sans engagement.", ["abby-pricing-2026"]),

"hostingProviders": {"value":["Amazon Web Services"],"status":"declared","sourceIds":["abby-certificate-20260930","abby-security-20261112","abby-legal-20261112"],"checkedAt":"2026-11-12","note":"AWS est inclus dans le certificat. La page Sécurité répartit fichiers, production et sauvegardes entre Paris, Irlande et Francfort. Les autres prestataires et accès restent à vérifier au contrat."},
"iso27001Scope": {"value":{"evidenceKind":"certificate","legalEntity":"Abby","standard":"ISO/IEC 27001:2022","certificateNumber":"123418 (Issue 2)","certificationBody":"Prescient Security LLC","validFrom":"2025-08-25","validUntil":"2028-08-24","statementOfApplicability":"Version 3.6 du 28 septembre 2026","scopeText":"SMSI du logiciel cloud Abby : facturation, dépenses, trésorerie, rapports comptables et obligations fiscales, dont la facturation électronique en France, avec l’infrastructure AWS.","platformRelation":"explicit_platform","validity":"valid"},"status":"documented","sourceIds":["abby-certificate-20260930"],"checkedAt":"2026-11-12","note":"Certificat et annexe lus. Transfert de Gradient Certification Inc. à Prescient Security le 3 septembre 2026 ; dernière révision le 30 septembre. Validité soumise aux audits de surveillance."}
},
  b2brouter: {
    availability: {
      sendsInvoices: available("Plans Professional et Business pour la conformité française", ["b2brouter-pricing-2026"]),
      receivesInvoices: available("Plans Professional et Business pour la conformité française", ["b2brouter-pricing-2026"]),
      eReporting: available("Plans Professional et Business pour la conformité française", ["b2brouter-pricing-2026", "b2brouter-france-api-2026"]),
    },
    directImport: documented<DirectImportDetail>({
      acceptsThirdPartyFile: true,
      formats: ["PDF", "XML"],
      preservesEmbeddedXml: null,
      requiresReentry: null,
    }, ["b2brouter-free-2026", "b2brouter-pricing-2026"], "Import manuel publié. La conservation de l'XML embarqué dans un Factur-X tiers et l'absence de ressaisie ne sont pas précisées."),
    terminationTerms: documented("Le plan peut être modifié depuis le compte et le renouvellement automatique peut être désactivé. Les modalités de remboursement ne sont pas publiées dans la page tarifaire.", ["b2brouter-pricing-2026"]),
  },
  dext: {
    availability: {
      sendsInvoices: documented({ stage: "available", scope: "Compte Dext Facturation, limité à 5 documents de vente par an dans l’offre gratuite" }, ["dext-pa-2026", "dext-send-electronic-2026", "dext-free-limits-20261013"], "Factures, acomptes et avoirs partagent ce quota. La réception est annoncée sans limite ; aucun équivalent en nombre de factures n’est calculé.", "2026-10-20"),
      receivesInvoices: available("Compte de facturation électronique Dext", ["dext-pa-2026"]),
      eReporting: available("Compte de facturation électronique Dext", ["dext-pa-2026"]),
    },
    directImport: documented<DirectImportDetail>({
      acceptsThirdPartyFile: true,
      formats: ["PDF", "image"],
      preservesEmbeddedXml: null,
      requiresReentry: null,
    }, ["dext-add-documents-2026", "dext-send-electronic-2026"], "L'ajout de documents et l'envoi par la PA sont décrits. Le traitement d'un Factur-X tiers et de son XML embarqué n'est pas précisé."),
    terminationTerms: documented("Le compte gratuit n'impose pas d'engagement. Les conditions applicables aux offres payantes dépendent de l'abonnement.", ["dext-pricing-2026"]),
  },
  docnova: {
    overagePricing: documented("La grille affiche Basic à 5 € par mois pour 10 documents, Standard à 15 € pour 30 documents et Premium à 25 € pour 100 documents. Enterprise est sur contact. TVA, prix des dépassements et conditions API restent à confirmer ; ces volumes ne sont pas convertis en quotas de factures.", ["docnova-pricing-20261022", "docnova-pricing-frame-20261022"], "La grille exclut les intégrations ERP par API de Free, Basic, Standard et Premium.", "2026-10-22"),
    exitTerms: documented<ExitTerms>({
      bulkExport: null,
      formats: ["PDF", "XML"],
      postTerminationAccess: null,
      fees: null,
    }, ["docnova-pricing-20261022", "docnova-pricing-frame-20261022"], "La vue, le téléchargement et l’envoi PDF/XML sont inclus dans Free. La grille ne précise pas une restitution complète en masse des factures, pièces et statuts, ni l’accès après résiliation.", "2026-10-22"),
  },
  doxallia: {
    iso27001Scope: documented<Iso27001ScopeDetail>({
      evidenceKind: "certificate",
      legalEntity: "DOXALLIA",
      standard: "NF EN ISO/IEC 27001:2023 / ISO/IEC 27001:2022",
      certificateNumber: "2023/105178.4",
      certificationBody: "AFNOR Certification",
      validFrom: "2025-10-24",
      validUntil: "2026-06-19",
      statementOfApplicability: "Déclaration d'applicabilité version 5 du 18 juin 2025",
      scopeText: "Système d'archivage électronique, hébergement de données de santé et plateforme de traitement de factures électroniques.",
      platformRelation: "explicit_platform",
      validity: "expired",
    }, ["doxallia-iso27001-certificate-2026", "doxallia-iso27001-renewal-2026", "doxallia-invoxia-iso-scope-2026", "doxallia-hds-2026-09"], "L’ancien certificat ISO détaillé ci-dessus a expiré. Le nouveau certificat Bureau Veritas HDS V2 FR102189 couvre le 20 juin 2026 au 19 juin 2029 et atteste aussi ISO 27001:2022, avec une DDA SAE HDS PDP V7 du 14 mai 2026. Sa date HDS n’est pas reportée comme date du certificat ISO distinct, qui reste à rattacher.", "2026-09-14"),
  },
  esker: {
    iso27001Scope: declared<Iso27001ScopeDetail>({
      evidenceKind: "scope_statement",
      legalEntity: null,
      standard: "ISO/IEC 27001",
      certificateNumber: null,
      certificationBody: null,
      validFrom: null,
      validUntil: null,
      statementOfApplicability: null,
      scopeText: "Toutes les activités de la plateforme cloud Esker on Demand.",
      platformRelation: "service_family",
      validity: "not_published",
    }, ["esker-iso27001-scope-2026"], "Esker publie un périmètre couvrant ses activités cloud. Le certificat courant, son titulaire exact, son numéro et ses dates de validité n'ont pas été retrouvés dans les sources publiques retenues."),
  },
  "fiducial-cloud": {
    availability: {
      sendsInvoices: available("Module Facilia Ventes", ["fiducial-pricing-2026"]),
      receivesInvoices: available("Module Facilia Achats", ["fiducial-pricing-2026"]),
    },
    overagePricing: documented("0,15 € HT par facture électronique reçue. Les paiements ou encaissements en ligne optionnels sont annoncés à 0,50 € HT par opération.", ["fiducial-pricing-2026"]),
    exitTerms: documented<ExitTerms>({
      bulkExport: null,
      formats: [],
      postTerminationAccess: null,
      fees: null,
    }, ["fiducial-pricing-2026"], "Un export des données financières est publié, sans inventaire complet des fichiers remis au départ."),
    terminationTerms: documented("Abonnement mensuel sans engagement, reconduit tacitement chaque mois et résiliable à tout moment.", ["fiducial-pricing-2026"]),
  },
  flowie: {
    hostingProviders: {"value":["Google Cloud"],"status":"declared","sourceIds":["flowie-procurement-20261112","flowie-changelog-20261112"],"checkedAt":"2026-11-12","note":"Le guide Exchange, complété les 6 et 7 novembre, déclare Google Cloud Paris (europe-west9) pour la production. Le site sécurité antérieur indiquait S3NS Paris et une reprise en Belgique. Périmètre produit, DPA et traitements nationaux via Sovos à rapprocher avant d’étendre cette déclaration à toute l’offre."},
    iso27001Scope: declared<Iso27001ScopeDetail>({
      evidenceKind: "renewal_statement",
      legalEntity: null,
      standard: "ISO/IEC 27001:2022",
      certificateNumber: "122245",
      certificationBody: "Prescient Security LLC",
      validFrom: null,
      validUntil: null,
      statementOfApplicability: null,
      scopeText: null,
      platformRelation: "not_established",
      validity: "not_published",
    }, ["flowie-security-20261002"], "La page mentionne un renouvellement en cours et publie le numéro 122245 tout en renvoyant le certificat courant sous NDA. Dates, titulaire et périmètre certifié restent à vérifier sur le document. Ses déclarations sur la résidence UE et les transferts des sous-traitants demandent un recoupement contractuel.", "2026-10-02"),

"declaredSubprocessors": {"value":["Google Cloud","Okta (Auth0)","Sovos"],"status":"declared","sourceIds":["flowie-procurement-20261112"],"checkedAt":"2026-11-12","note":"Liste limitée à Exchange : hébergement Paris, connexion utilisateur dans un tenant UE, transmission Sovos selon le pays destinataire. Le guide distingue les fonctions IA optionnelles de l’application et annonce qu’Exchange n’envoie pas le contenu documentaire à un modèle. Liste complète applicable au contrat sur demande."},
"exitTerms": {"value":{"bulkExport":true,"formats":["UBL 2.1","CII","Factur-X","JSON"],"postTerminationAccess":"Export complet annoncé dans les 30 jours après la fin du contrat ; suppression annoncée à 60 jours.","fees":null},"status":"documented","sourceIds":["flowie-procurement-20261112"],"checkedAt":"2026-11-12","note":"Déclaration publique pour Exchange ; contrat et DPA prévalent. Accès de consultation, frais et portée des autres produits ne sont pas détaillés."}
},
  ipaidthat: {
    exitTerms: documented<ExitTerms>({ bulkExport: null, formats: [], postTerminationAccess: null, fees: null }, ["ipaidthat-portabilite-20261004"], "L’aide décrit la portabilité entrante de la ligne d’annuaire, avec un délai minimum de 10 jours. L’historique des factures et leurs cycles restent chez la PA précédente ; la procédure transfère la ligne, sans reprendre les factures passées. Les conditions d’export complet et d’accès après résiliation restent à obtenir auprès de cette PA.", "2026-10-04"),
  },
  infologic: {
    iso27001Scope: declared<Iso27001ScopeDetail>({
      evidenceKind: "scope_statement",
      legalEntity: null,
      standard: "ISO/IEC 27001:2022",
      certificateNumber: null,
      certificationBody: "AFNOR",
      validFrom: null,
      validUntil: null,
      statementOfApplicability: null,
      scopeText: "Développement, commercialisation, intégration, hébergement et maintenance de l’ERP Copilote et de ses services en ligne, dont la PA (facturation électronique).",
      platformRelation: "explicit_platform",
      validity: "not_published",
    }, ["infologic-iso-20261022", "infologic-certificate-20261022"], "L’éditeur annonce une certification délivrée par AFNOR, prenant effet le 27 août 2025. Le certificat signé courant, son titulaire exact, son numéro et ses dates de validité restent à rattacher ; cette date annoncée n’est pas reportée comme période certifiée vérifiée.", "2026-10-22"),
  },
  fulll: {
    availability: {
      sendsInvoices: available("Conformité Flash et environnement fulll", ["fulll-pa-2026"]),
      receivesInvoices: available("Conformité Flash et environnement fulll", ["fulll-pa-2026"]),
      eReporting: available("Conformité Flash et environnement fulll", ["fulll-pa-2026"]),
    },
    exitTerms: documented<ExitTerms>({
      bulkExport: null,
      formats: ["factures réglementaires"],
      postTerminationAccess: null,
      fees: null,
    }, ["fulll-pa-2026"], "Le téléchargement et la portabilité sont annoncés, mais la procédure de sortie, le délai et le coût ne sont pas publiés."),
  },
  indy: {
    availability: {
      sendsInvoices: documented({ stage: "announced", scope: "Émission PA à PA depuis Indy" }, ["indy-emission-20261020"], "L’aide mise à jour le 22 septembre exclut une émission structurée via le réseau PA déjà disponible. L’ouverture générale et sa date restent à confirmer ; la facturation PDF classique reste distincte.", "2026-10-20"),
      receivesInvoices: available("Service de facturation Indy", ["indy-invoicing-2026"]),
      eReporting: available("Service de facturation Indy", ["indy-invoicing-2026"]),
    },
    terminationTerms: documented("Service de facturation électronique annoncé sans engagement.", ["indy-invoicing-2026"]),
  },
  pennylane: {
    hostingProviders: {"value":["S3NS"],"status":"declared","sourceIds":["pennylane-whitepaper-v31-20261116","pennylane-subprocessors-2026-09"],"checkedAt":"2026-11-16","note":"Le document d’octobre nomme S3NS pour le cadre PA. La liste de septembre mentionnait aussi Outscale et Scalingo ; les dates de bascule et la répartition de ces traitements restent à préciser."},
    declaredSubprocessors: declared(["Outscale", "S3NS", "Scalingo", "Cryptolog International (Universign)"], ["pennylane-subprocessors-2026-09"], "Extrait des prestataires explicitement rattachés à la PA : hébergement et vérification d’identité. La liste générale contient d’autres prestataires selon les services utilisés.", "2026-09-14"),
    iso27001Scope: documented<Iso27001ScopeDetail>({
      evidenceKind: "certificate",
      legalEntity: "Pennylane",
      standard: "ISO/IEC 27001:2022",
      certificateNumber: "IS 786660",
      certificationBody: "BSI",
      validFrom: "2026-09-20",
      validUntil: "2029-09-19",
      statementOfApplicability: "DDA v2.0 du 24 juin 2026",
      scopeText: "Services SaaS de production comptable et de gestion financière, sans exclusions.",
      platformRelation: "service_family",
      validity: "valid",
    }, ["pennylane-iso27001-20261002", "pennylane-iso27001-2026-09", "pennylane-security-20260920"], "Le PDF renouvelé, émis le 23 juillet 2026, remplace le document précédemment arrivé à échéance. Le certificat couvre le SMSI des activités SaaS ; sa portée reste distincte d’une certification de produit PA.", "2026-10-02"),
    availability: {
      sendsInvoices: documented({ stage: "available", scope: "Offre gratuite micro-entreprise et offres Pennylane" }, ["pennylane-free-2026", "pennylane-einvoice-20261202"], "L’aide du 2 décembre précise les droits du dirigeant et du cabinet. L’envoi s’active après signature du consentement de réception ou vérification de l’identité de la personne qui l’active.", "2026-12-02"),
      receivesInvoices: available("Offre gratuite micro-entreprise et offres Pennylane", ["pennylane-free-2026"]),
      eReporting: available("Selon le parcours et l'offre Pennylane", ["pennylane-formats-2026"]),
    },
    directImport: documented<DirectImportDetail>({
      acceptsThirdPartyFile: true,
      formats: ["Factur-X"],
      preservesEmbeddedXml: null,
      requiresReentry: null,
    }, ["pennylane-import-facturx-2026", "pennylane-formats-2026"], "L'import Factur-X par API est documenté à partir du plan Essentiel. Le comportement du dépôt web et la conservation à l'identique de l'XML ne sont pas publiés."),
    exitTerms: documented<ExitTerms>({
      bulkExport: null,
      formats: ["Factur-X", "XML"],
      postTerminationAccess: null,
      fees: null,
    }, ["pennylane-formats-2026"], "Le téléchargement du Factur-X et de son XML est documenté. La restitution en masse et l'accès après résiliation ne le sont pas."),
    terminationTerms: documented("L'offre gratuite micro-entreprise est sans engagement. Les conditions des offres payantes restent à lire dans le contrat souscrit.", ["pennylane-free-2026"]),
  },
  qonto: {
    availability: {
      sendsInvoices: available("Qonto Facturation, avec ou sans compte professionnel", ["qonto-invoicing-2026"]),
      receivesInvoices: available("Qonto Facturation, avec ou sans compte professionnel", ["qonto-invoicing-2026", "qonto-flow-2026"]),
      eReporting: documented({ stage: "beta", scope: "Transactions B2B transfrontalières, flux 10.1, organisations françaises éligibles sur le web" }, ["qonto-invoicing-20261014"], "L’aide du 1er octobre, relue le 14, conserve cette limite. Les champs BT-10/BT-13 y restent annoncés mi-octobre et les adresses par établissement fin octobre ; leur livraison actuelle reste à confirmer.", "2026-10-14"),
    },
    terminationTerms: documented("Le changement de PA est initié par la nouvelle plateforme et confirmé par le client par courriel. Qonto annonce un transfert effectif sous cinq jours ouvrés après confirmation. L’export complet de l’historique des factures reste à documenter séparément.", ["qonto-formats-portability-2026-09"], undefined, "2026-09-16"),
  },
  sellsy: {
    availability: {
      sendsInvoices: available("Sellsy PA, selon l'offre activée", ["sellsy-invoicing-2026", "sellsy-activation-2026"]),
      receivesInvoices: available("Sellsy PA de réception", ["sellsy-invoicing-2026", "sellsy-reception-2026"]),
      eReporting: documented({ stage: "announced", scope: "Fonction en développement, objectif annoncé : fin 2026" }, ["sellsy-rollout-2026-09"], "L’aide indique l’absence de transmission e-reporting à ce stade. L’échéance annoncée n’est pas une disponibilité acquise.", "2026-09-16"),
    },
    exitTerms: documented<ExitTerms>({
      bulkExport: null,
      formats: ["CSV", "FEC"],
      postTerminationAccess: null,
      fees: null,
    }, ["sellsy-accountants-2026"], "Des exports comptables sont publiés, sans procédure complète de restitution après résiliation."),
    terminationTerms: documented("L'offre Standard étudiée affiche un engagement de douze mois. Les conditions précises de résiliation restent contractuelles.", ["sellsy-pricing-2026"]),
    declaredSubprocessors: {"value": ["AWS (copie hebdomadaire des sauvegardes sur S3)"], "status": "declared", "sourceIds": ["sellsy-backups-20261101"], "checkedAt": "2026-11-01", "note": "Sauvegardes nocturnes sur 14 jours et copie hebdomadaire chiffrée sur 12 semaines. Le pays de cette copie et une liste exhaustive de sous-traitants ne sont pas indiqués ; aucune localisation n’est déduite."},
    hostingProviders: declared(["Scaleway"], ["sellsy-invoicing-2026", "sellsy-accountants-2026"], "Sellsy annonce un hébergement en France chez Scaleway. Cette déclaration ne décrit pas nécessairement tous les sous-traitants de l'offre."),
  },
  septeo: {
    availability: {
      sendsInvoices: available("Plateforme Septeo Ingeneo", ["septeo-pa-2026"]),
      receivesInvoices: available("Plateforme Septeo Ingeneo", ["septeo-pa-2026"]),
      eReporting: available("Plateforme Septeo Ingeneo", ["septeo-pa-2026"]),
    },
    exitTerms: documented<ExitTerms>({
      bulkExport: null,
      formats: [],
      postTerminationAccess: null,
      fees: null,
    }, ["septeo-pa-2026"], "La récupération des données est prévue dans le contrat, mais sa procédure et ses formats ne sont pas publiés."),
  },
  shine: {
    availability: {
      sendsInvoices: documented({ stage: "available", scope: "Émission électronique B2B depuis Shine Facture, avec ou sans compte professionnel" }, ["shine-pa-2026", "shine-activation-2026", "shine-send-20261022"], "L’aide exclut actuellement l’envoi de factures électroniques à une entité publique depuis Shine Facture. Cette limite B2G ne remet pas en cause l’émission B2B documentée.", "2026-10-22"),
      receivesInvoices: available("Shine Facture, avec ou sans compte professionnel", ["shine-pa-2026", "shine-activation-2026"]),
    },
    terminationTerms: documented("L'offre de facturation étudiée est annoncée sans engagement.", ["shine-pricing-2026"]),

"exitTerms": {"value":{"bulkExport":null,"formats":[],"postTerminationAccess":"Les CGU conservent l’accès ou la récupération des factures électroniques déjà émises lorsque la loi l’exige.","fees":null},"status":"documented","sourceIds":["shine-migration-terms-20261112"],"checkedAt":"2026-11-12","note":"L’article 4.7 prévoit pour les anciens comptes portés par Serensia une migration vers la PA Shine avec notification au moins 30 jours avant. Les factures antérieures restent régies par les conditions Serensia ; calendrier individuel et export complet à confirmer."}
},
  superpdp: {
    availability: {
      sendsInvoices: available("Compte en ligne et API en production", ["superpdp-features-2026", "superpdp-production-2026"]),
      receivesInvoices: available("Compte en ligne et API en production", ["superpdp-features-2026", "superpdp-production-2026"]),
      eReporting: available("Compte en ligne et API en production", ["superpdp-features-2026", "superpdp-pricing-2026"]),
    },
    overagePricing: documented("Au-delà de 1 000 factures par mois, le compte bascule sur l'offre API : 0,01 € HT par facture jusqu'à 10 000, 0,005 € de 10 000 à 100 000, puis 0,0025 €. KYC/KYB : 2 € HT. Minimum global : 10 € HT par an.", ["superpdp-pricing-2026"]),
  },
  tiime: {
    availability: {
      sendsInvoices: available("Offre Tiime Invoice et PA Tiime", ["tiime-pa-2026", "tiime-pricing-2026"]),
      receivesInvoices: available("Offre Tiime Invoice et PA Tiime", ["tiime-pa-2026", "tiime-pricing-2026"]),
      eReporting: available("Offre Tiime Invoice et PA Tiime", ["tiime-pa-2026"]),
    },
    exitTerms: {"value":{"bulkExport":null,"formats":["FEC","Factur-X"],"postTerminationAccess":"Accès aux factures et à leur historique pendant douze mois après changement de PA ou désactivation, avec poursuite des statuts et e-reporting de la dernière période. Maintien limité en cas de présomptions sérieuses de fraude selon l’article 13.5.","fees":"Maintien de ces services sans frais pendant douze mois ; autres abonnements Tiime régis par leurs propres conditions."},"status":"documented","sourceIds":["tiime-accountant-2026","tiime-cps-20261120","tiime-portability-20261124"],"checkedAt":"2026-11-24","note":"L’article 13 inclut l’export standard de PDF Factur-X et de l’historique des statuts. Le format de cet historique et le caractère groupé de l’export restent à préciser."},
    terminationTerms: {"value":"Contrat PA à durée indéterminée ; demande de résiliation par écrit à aide@tiime.fr. Le changement est initié par la nouvelle PA et Tiime répond sous cinq jours ouvrés. Les autres services Tiime ne sont pas résiliés automatiquement.","status":"documented","sourceIds":["tiime-pricing-2026","tiime-cps-20261120","tiime-portability-20261124"],"checkedAt":"2026-11-24","note":"Articles 11 à 13 des CPS du 20 novembre ; la page d’aide confirme un changement sans frais et le suivi des anciennes factures pendant douze mois."},
    hostingProviders: declared(["Amazon Web Services", "Google Cloud Platform", "At Tiime"], ["tiime-subprocessors-2026"], "La liste Tiime attribue des fonctions d'hébergement ou d'infrastructure à ces entités, avec des localisations distinctes."),
    declaredSubprocessors: declared([
      "Amazon Web Services",
      "Amplitude",
      "At Tiime",
      "Elastic",
      "Front",
      "Google Cloud Platform",
      "Intercom",
      "Jira",
      "Okta",
      "Powens",
      "Slack",
      "Tiime Apps",
      "Tiime Care",
      "Tiime Management Financial Services",
    ], ["tiime-subprocessors-2026"], "Liste déclarée par Tiime. La présence dans cette liste ne signifie pas que chaque sous-traitant intervient dans chaque parcours utilisateur."),

"overagePricing": {"value":"Dès le mois suivant le dépassement du seuil de 1 000 factures électroniques mensuelles, Tiime peut proposer une offre adaptée ou facturer les factures reçues excédentaires.","status":"documented","sourceIds":["tiime-cps-20261120","tiime-pricing-20261124"],"checkedAt":"2026-11-24","note":"Article 8.1 des CPS du 20 novembre. Le prix unitaire des dépassements n’a pas été retrouvé sur la page tarifaire relue ; la promotion Black Friday est exclue de la comparaison."}
},

"azopio": {"hostingProviders":{"value":["OVHcloud"],"status":"declared","sourceIds":["azopio-security-20261112"],"checkedAt":"2026-11-12","note":"La politique nomme OVH pour les serveurs, une sauvegarde chez OVH en France et une seconde chez un autre prestataire européen non nommé. Le pays des serveurs de production n’y est pas explicitement fixé."},"declaredSubprocessors":{"value":["OVHcloud","Nylas","Powens","Bridge","Stripe","ProAbono"],"status":"declared","sourceIds":["azopio-security-20261112"],"checkedAt":"2026-11-12","note":"Prestataires décrits selon leur fonction : hébergement, collecte e-mail, connexion bancaire, initiation de paiement et gestion de l’abonnement. Cette page ne démontre pas que chacun traite les flux réglementaires PA."}},
"dougs": {"hostingProviders":{"value":["Google","Amazon"],"status":"declared","sourceIds":["dougs-privacy-20261104"],"checkedAt":"2026-11-12","note":"L’article 7.2 nomme Google et Amazon pour l’hébergement ; l’article 7.3 nomme Google Cloud pour les archives MCP. Localisation et périmètre PA exacts restent à préciser."},"declaredSubprocessors":{"value":["Google","Amazon","Intercom","Anthropic","OpenAI","Datadog","Mixpanel"],"status":"declared","sourceIds":["dougs-privacy-20261104"],"checkedAt":"2026-11-12","note":"La politique du 4 novembre nomme ces prestataires selon leurs usages, dont support automatisé, OCR, traitements internes, journaux et mesure d’usage MCP. Le connecteur tiers reste facultatif. La liste complète et la répartition des données PA sont à contrôler au contrat."}},
"basikon": {"iso27001Scope":{"value":{"evidenceKind":"certificate","legalEntity":"BASIKON","standard":"ISO/IEC 27001:2022","certificateNumber":"IS 835710","certificationBody":"BSI","validFrom":"2026-02-03","validUntil":"2029-02-02","statementOfApplicability":"v1.2 du 30 novembre 2025","scopeText":"Plateforme SaaS Basikon, conception, développement, exploitation, processus du personnel et infrastructure de support.","platformRelation":"service_family","validity":"valid"},"status":"documented","sourceIds":["basikon-bsi-20261112"],"checkedAt":"2026-11-12","note":"Registre BSI contrôlé. La portée certifiée est la plateforme SaaS, sans mention explicite de la PA française."}},
"gestav": {"exitTerms":{"value":{"bulkExport":true,"formats":[],"postTerminationAccess":"Migration PA : consultation et export à la demande des factures archivées et éléments associés maintenus gratuitement pendant 12 mois.","fees":"CGS : frais de changement de fournisseur abandonnés dès leur entrée en vigueur ; redevances de la période d’engagement en cours toujours dues."},"status":"documented","sourceIds":["gestav-cgs-20261112"],"checkedAt":"2026-11-12","note":"Le régime PA de l’article 21.3 se distingue du changement de fournisseur général (préavis d’un mois, transition de 30 jours et récupération d’au moins 30 jours). Formats précis non publiés dans le texte ; le chemin /portabilite annoncé dans les CGS répond 404 au contrôle. Conditions du contrat souscrit à vérifier."},"terminationTerms":{"value":"Sauf conditions particulières, durée d’un an avec reconduction annuelle ; opposition au moins un mois avant échéance. Le changement de fournisseur laisse dues les redevances de l’engagement en cours.","status":"documented","sourceIds":["gestav-cgs-20261112"],"checkedAt":"2026-11-12","note":"Les CGS distinguent la migration et la fin d’engagement. Les frais de changement de fournisseur abandonnés ne rendent pas le solde contractuel gratuit."}},
"ponsot-conseil-gestion": {
  terminationTerms: documented("L’abonnement mensuel ou annuel se renouvelle pour la même durée. Le cabinet peut résilier à tout moment depuis son compte ou le portail de paiement. La résiliation prend effet à la fin de la période en cours, sans remboursement partiel.", ["ponsot-cgu-20261210"], "L’article 11.5 distingue la résiliation ordinaire du changement de fournisseur.", "2026-12-12"),
  "exitTerms":{"value":{"bulkExport":null,"formats":["Factures au format d’origine"],"postTerminationAccess":"Pour changer de fournisseur, le cabinet donne un préavis de deux mois au maximum. Le service reste accessible pendant les trente jours de transition après résiliation, avec prolongation possible pour raison technique justifiée. Après un essai sans abonnement, le cabinet dispose de trente jours en lecture seule pour exporter ses données.","fees":"Ponsot prévoit la gratuité du changement de fournisseur, de l’extraction et du transfert des données."},"status":"documented","sourceIds":["ponsot-cgu-20261210"],"checkedAt":"2026-12-12","note":"Les articles 11.2 et 15 prévoient la restitution des factures, statuts de cycle de vie, journaux de piste d’audit et preuves d’archivage. Les formats des journaux et la procédure d’export en masse restent à préciser."},"hostingProviders":{"value":["Scalingo","3DS Outscale"],"status":"declared","sourceIds":["ponsot-cgu-20261210"],"checkedAt":"2026-12-12","note":"Hébergeurs nommés dans l’annexe 2 ; vérification contractuelle du déploiement à compléter."},"declaredSubprocessors":{"value":["Scalingo","Brevo","Stripe Payments Europe","Pappers","Mistral AI","Staan (Qwant)","Sentry","Ionite B.V."],"status":"declared","sourceIds":["ponsot-cgu-20261210"],"checkedAt":"2026-12-12","note":"L’annexe 2 distingue les missions. Sentry supervise les erreurs applicatives et Ionite publie l’adresse Peppol du cabinet aux Pays-Bas."},
"availability": {"sendsInvoices":{"value":{"stage":"announced","scope":"Suite destinée aux avocats, après vérification du cabinet et mandat PA"},"status":"declared","sourceIds":["ponsot-home-20261112","ponsot-cgu-20261112"],"checkedAt":"2026-11-12","note":"Fonctions décrites au contrat ; cette lecture ne vérifie pas une mise en service effective."},"receivesInvoices":{"value":{"stage":"announced","scope":"Suite destinée aux avocats, après vérification du cabinet et mandat PA"},"status":"declared","sourceIds":["ponsot-home-20261112","ponsot-cgu-20261112"],"checkedAt":"2026-11-12","note":"Fonctions décrites au contrat ; cette lecture ne vérifie pas une mise en service effective."}}
},
"zefyr": {"hostingProviders":{"value":["Alpilink"],"status":"declared","sourceIds":["zefyr-faq-20261112"],"checkedAt":"2026-11-12","note":"Hébergement à Grenoble déclaré dans la FAQ, sans audit indépendant."},"exitTerms":{"value":{"bulkExport":null,"formats":[],"postTerminationAccess":null,"fees":null},"status":"documented","sourceIds":["zefyr-faq-20261112"],"checkedAt":"2026-11-12","note":"La FAQ conseille de conserver quelques jours avant résiliation pour exporter les données. Le format et la récupération après clôture restent inconnus."}}
,
"cleartax": {"hostingProviders":{"value":["S3NS"],"status":"declared","sourceIds":["cleartax-trust-20261116"],"checkedAt":"2026-11-16","note":"Le centre de confiance nomme S3NS France pour la région France. Une qualification SecNumCloud précise ou la vérification du déploiement ne découlent pas de cette déclaration."},"iso27001Scope":{"value":{"evidenceKind":"scope_statement","legalEntity":null,"standard":"ISO/IEC 27001:2022","certificateNumber":null,"certificationBody":null,"validFrom":null,"validUntil":null,"statementOfApplicability":null,"scopeText":"Certification annoncée par le centre de confiance global de ClearTax.","platformRelation":"organization_only","validity":"not_published"},"status":"declared","sourceIds":["cleartax-trust-20261116"],"checkedAt":"2026-11-16","note":"Le centre annonce la norme, mais ne donne pas de certificat, de dates ou de portée vérifiables pour la PA française."}},
"open-bee": {"hostingProviders":{"value":["Orange Business"],"status":"declared","sourceIds":["openbee-hosting-20261013-20261116","orange-secnumcloud-20261007-20261116"],"checkedAt":"2026-11-16","note":"Open Bee déclare des ressources physiques dédiées et deux sites pour sa PA et sa GED. Orange présente plusieurs offres qualifiées ; l’offre exacte du contrat Open Bee et son périmètre ANSSI restent à rapprocher."}},
"ytems": {"exitTerms":{"value":{"bulkExport":null,"formats":["PDF"],"postTerminationAccess":null,"fees":null},"status":"documented","sourceIds":["ytems-faq-20261116"],"checkedAt":"2026-11-16","note":"La FAQ prévoit la sélection et le téléchargement des documents. Elle annonce un archivage de dix ans, sans préciser dans cette rubrique la remise intégrale structurée ou l’accès après résiliation."},"iso27001Scope":{"value":{"evidenceKind":"scope_statement","legalEntity":null,"standard":"ISO/IEC 27001","certificateNumber":null,"certificationBody":null,"validFrom":null,"validUntil":null,"statementOfApplicability":null,"scopeText":"SMSI de l’ensemble de l’entreprise et de ses processus, du développement au support et aux accès, selon la déclaration de Ytems.","platformRelation":"organization_only","validity":"not_published"},"status":"declared","sourceIds":["ytems-iso-declaration-20260427-20261116"],"checkedAt":"2026-11-16","note":"Complément historique retrouvé : article mis à jour le 27 avril, sans certificat téléchargeable identifié. La validité et le libellé précis du périmètre PA restent à vérifier."}}
,
"neotimo": {"availability":{"receivesInvoices":{"value":{"stage":"available","scope":"Inscription Neotimo et réception des factures dans le tableau de bord"},"status":"declared","sourceIds":["neotimo-home-20261124"],"checkedAt":"2026-11-24","note":"La page annonce une inscription à l’annuaire dès la création du compte et la réception immédiate des factures. Cette disponibilité est déclarée par l’éditeur, sans test d’un compte client."},"sendsInvoices":{"value":{"stage":"announced","scope":"Émission par imprimante virtuelle, ouverture progressive avant septembre 2027"},"status":"declared","sourceIds":["neotimo-home-20261124"],"checkedAt":"2026-11-24","note":"Le passage consacré au déploiement annonce une ouverture progressive avec information des utilisateurs par e-mail. Les formules générales de l’accueil sur l’émission ne datent pas une disponibilité générale."}}},
"entropics": {"directImport":{"value":{"acceptsThirdPartyFile":true,"formats":["Factur-X","PDF","Word","Excel"],"preservesEmbeddedXml":null,"requiresReentry":null},"status":"documented","sourceIds":["entropics-zenpa-20261124"],"checkedAt":"2026-11-24","note":"L’offre Gratuite donne à chaque AFE une adresse e-mail pour les ventes, limitée aux expéditeurs autorisés. L’assistant convertit PDF, Word ou Excel et propose les données à corriger ; original et version enrichie sont conservés. La conservation d’un XML embarqué et la ressaisie éventuelle ne sont pas précisées."},"availability":{"eReporting":{"value":{"stage":"announced","scope":"E-reporting et opérations internationales concernés, annoncés progressivement"},"status":"declared","sourceIds":["entropics-zenpa-20261124"],"checkedAt":"2026-11-24","note":"La FAQ regroupe e-reporting, opérations internationales et Chorus Pro parmi les fonctions à déployer progressivement. Aucune date de disponibilité générale n’est donnée."}}},
"treso2": {"hostingProviders":{"value":["Scaleway"],"status":"declared","sourceIds":["treso2-faq-security-20261124"],"checkedAt":"2026-11-24","note":"La FAQ nomme Scaleway pour les données de la plateforme TRESO2. Le service cloud exact et le périmètre contractuel ne sont pas publiés dans cette réponse."}}
};

function defaultResearch(platformSlug: string): PlatformResearchProfile {
  const pending = <T>(note: string): Evidence<T> => ({
    ...unknown<T>(note),
    checkedAt: ["basikon", "konica-minolta", "ponsot-conseil-gestion", "zefyr"].includes(platformSlug) ? "2026-11-12" : platformSlug === "swile" ? "2026-11-01" : ["befresh", "factureapp", "insiders-technologies", "kalanda", "my-eddy", "ratioo"].includes(platformSlug) ? "2026-10-14" : ["blg", "fiskaltrust"].includes(platformSlug) ? "2026-09-14" : PLATFORM_RESEARCH_CHECKED_AT,
  });
  return {
    platformSlug,
    availability: {
      sendsInvoices: pending("Le site ne permet pas de distinguer une disponibilité générale d'une fonction limitée, bêta ou seulement annoncée."),
      receivesInvoices: pending("Le site ne permet pas de distinguer une disponibilité générale d'une fonction limitée, bêta ou seulement annoncée."),
      eReporting: pending("Le site ne permet pas de distinguer une disponibilité générale d'une fonction limitée, bêta ou seulement annoncée."),
    },
    directImport: pending("Aucune procédure publique assez précise ne confirme l'import direct d'un Factur-X produit par un autre logiciel."),
    overagePricing: pending("Le prix exact des dépassements ou le passage au palier suivant n'est pas publié."),
    exitTerms: pending("L'inventaire des données rendues, leur format, le délai, le coût et l'accès après résiliation ne sont pas publiés ensemble."),
    terminationTerms: pending("Les règles de résiliation applicables à l'offre étudiée ne sont pas publiées avec assez de précision."),
    hostingProviders: pending("Aucun hébergeur applicable à la plateforme agréée n'est nommé dans les sources retenues."),
    declaredSubprocessors: pending("Aucune liste de sous-traitants applicable à la plateforme agréée n'est reliée à la fiche."),
    iso27001Scope: pending("Le certificat public, son titulaire, sa validité et le texte exact du périmètre ne sont pas reliés à la fiche."),
  };
}

export const platformResearchProfiles: PlatformResearchProfile[] = platforms.map((platform) => {
  const base = defaultResearch(platform.slug);
  const override = researchOverrides[platform.slug];
  return {
    ...base,
    ...override,
    availability: { ...base.availability, ...override?.availability },
  };
});

export const platformResearchBySlug = new Map(platformResearchProfiles.map((profile) => [profile.platformSlug, profile]));

export function researchForPlatform(slug: string): PlatformResearchProfile {
  const profile = platformResearchBySlug.get(slug);
  if (!profile) throw new Error(`Recherche de plateforme absente : ${slug}`);
  return profile;
}

export function collectResearchSourceIds(profile: PlatformResearchProfile): string[] {
  const sourceIds = new Set<string>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (!value || typeof value !== "object") return;
    for (const [key, item] of Object.entries(value)) {
      if (key === "sourceIds" && Array.isArray(item)) {
        for (const sourceId of item) if (typeof sourceId === "string") sourceIds.add(sourceId);
      } else visit(item);
    }
  };
  visit(profile);
  return [...sourceIds];
}
