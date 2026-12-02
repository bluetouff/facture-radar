# Veille publique des incidents PA

Dernière revue : [24 novembre 2026](revue-pa-2026-11-24.md). La recherche couvre les 159 PA courantes, avec LegalInvoice conservée en historique. Le journal réunit 170 avis : 160 de disponibilité et dix de sécurité. Les relevés précédents restent décrits ci-dessous. Période étudiée : depuis le 1er septembre 2026, heure de Paris.

## Relevé initial et premiers compléments

Les chiffres de cette section décrivent le relevé initial et ses premiers compléments. Les revues datées en fin de document retracent les évolutions ultérieures.

- Les **149 PA** ont fait l’objet de deux recherches nominatives le 16 septembre, puis d’une recherche nominative d’actualisation le 20 septembre. Les requêtes et URL trouvées sont archivées dans `docs/archives/incident-research-2026-09-16.json` et `docs/archives/incident-research-2026-09-20.json`. Ces résultats de recherche sont des pistes, pas des preuves de compromission. `src/data/incident-research.json` conserve la date et le périmètre par PA.
- **38 fiches de couverture de disponibilité** ont été examinées, avec des limites propres à chaque source : flux glissant, historique vide, page dynamique, ancien portail désactivé. La recherche des 149 noms et la lecture d’un historique sont deux contrôles différents.
- **47 avis** sont publiés, dont **9 portant explicitement sur les flux PA** et **3 concernant le service connecté Welyb/eFacture ou Welyb/AGIRIS CONNECT**. Parmi ces trois ajouts, la notification de sécurité est relayée par FrenchBreaches et attend une confirmation directe de l’éditeur. Zenfirst et Faktus sont publiés comme revendications non confirmées hors annuaire PA. La revendication visant Altagem est rattachée au service connecté documenté avec Iopole, avec impact PA non établi. VosFactures rejoint le journal avec une notification Factuali relayée par Fuites Infos, recoupée avec le communiqué du prestataire Fakturownia. Le journal compte cinq avis de sécurité. Certains avis se recoupent. Aucun classement ou taux de disponibilité n’est calculé.
- `/incidents/` propose filtres, cinq avis par page, trois sources par page et dix plateformes par page dans la couverture. Sans JavaScript, tous les éléments restent affichés. Les liens directs révèlent l’avis ou la plateforme recherchée.
- `/incidents.xml` est le flux RSS commun des **avis relus et publiés**. Il conserve l’identifiant de chaque avis lors des mises à jour et affiche la date de modification de la source lorsqu’elle est publiée. Une date connue au jour près reste dans la description ; `pubDate` est omis pour éviter d’inventer une heure.
- Les fiches, `/api/incidents.json`, `/api/corpus.json`, `llms-full.txt`, la ressource MCP `pacheck://corpus/incidents` et `get_platform` utilisent le même corpus. La version 2.2 du corpus incidents expose le niveau de confirmation (`verification`), le service concerné (`affectedService`) et le lien documenté avec une PA (`relationship`). Un logiciel hors PA possède `platformSlugs: []` et un `affectedService` obligatoire. Il apparaît dans le journal mais dans aucune fiche PA. Les consommateurs doivent gérer cette liste vide. Les dates acceptent un horodatage, une date calendaire ou `null`. `detectedAt` distingue détection et début réel ; `checkedAt` reste la date de consultation. `firstObservedAt` date notre première observation d’un avis sans date propre et reste distinct de sa publication inconnue. Une observation récente ne déplace pas un incident ancien dans la période. La résolution peut être annoncée avec une date inconnue. Les consommateurs doivent conserver ces incertitudes.

## Collecte légère

La fréquence demandée est **un relevé quotidien**, pas une surveillance à la minute. Le workflow `.github/workflows/incidents.yml` lance la collecte à 06 h 17 UTC. GitHub peut décaler l’exécution. Il n’y a aucune boucle de relance automatique.

Le registre `src/data/incident-watch-sources.json` contient **32 sources au total, couvrant 30 PA et le CERT-FR**, après ajout des flux Abby le 12 novembre, fulll le 16 et des deux environnements AGENA le 18 : RSS, trois API JSON et les pages publiques TrustEsker et Veryswing. Une exécution effectue au plus 32 lectures de contenu, avec quatre sources simultanées. La résolution DNS publique épinglée génère ses propres échanges réseau. Chaque URL est interrogée une seule fois ; une PA peut posséder plusieurs environnements de statut distincts.

```sh
npm run incidents:collect
```

Le workflow restaure l’état précédent, collecte et archive :

- `incident-watch-state` : observations, empreintes, file de revue persistante et dernier bilan ;
- `incident-watch-evidence` : réponses originales avec SHA-256, modifications du jour et file de revue.

Les artifacts sont conservés 30 jours ; l’état cumulatif est reporté d’une exécution à la suivante. Une indisponibilité prolongée au-delà de cette rétention demande une récupération manuelle. Une erreur de restauration arrête le travail au lieu de repartir silencieusement de zéro. La collecte reste sans droit d’écriture sur le dépôt ou le site.

Localement, les fichiers sont dans `tmp/incident-watch/`, exclu de Git. Un verrou empêche deux collectes concurrentes. Après un arrêt brutal, vérifier l’absence d’un collecteur encore actif avant de retirer `.collect-lock`.

Chaque source utilise TLS vérifié, une adresse DNS publique épinglée, une URL autorisée, un délai de 20 secondes et une limite de 2 Mio. Les redirections sont refusées. Saxes contrôle le XML ; DTD et entités externes sont refusées. Liens, origines, formats et dates sont contrôlés avant la mise en file. Les contenus externes sont des données non fiables, jamais du code ou des instructions à exécuter.

Le collecteur compare les empreintes et conserve les avis sortis des flux glissants. Better Stack publie plusieurs entrées pour un même avis : la dernière version est retenue indépendamment de l’ordre. Oh Dear peut donner le même lien racine à plusieurs avis. Chaque couple titre/date reçoit un identifiant stable ; les mises à jour de texte sont détectées sans fusionner les avis. Le lien reste limité à l’origine autorisée. Un retrait de message TrustEsker déclenche une revue, jamais une résolution automatique. Une liste vide dans une API dont le schéma ou la fenêtre est invalide produit un échec.

Les maintenances Statuspage sont reconnues par leur champ `maintenanceEndDate`, y compris avec un titre libre. Leur `pubDate` peut représenter le début prévu, parfois futur, ou une mise à jour après la fin de maintenance. Les deux dates, leur fuseau et le lien sont validés avant exclusion de la file d’incidents. Les avis de maintenance restent dans les réponses brutes archivées. Les incidents ordinaires conservent le contrôle interdisant une date future. Cette distinction corrige les échecs Axway et Pitney Bowes des collectes des 24 et 25 septembre 2026.

Les nouveaux éléments restent dans la file de revue même après un relevé sans changement. La conservation des données précède la publication : **la collecte est automatique, la qualification et la mise en production suivent la revue**. Le flux CERT-FR fournit des pistes de vulnérabilités ; ses avis ne deviennent pas automatiquement des incidents de PA.

## Revue utile, sans travail répété

Le réveil automatique Codex est **en pause** pour éviter la consommation automatique de tokens. Le workflow GitHub est un script déterministe, sans appel à un modèle. À la demande de l’utilisateur, lire d’abord les artifacts existants et examiner les changements utiles. Une recherche web supplémentaire répond à un signal concret ; la recherche générale des 159 PA n’est pas répétée chaque jour.

1. Lire la source originale et identifier l’entreprise, le produit, les pays et les services effectivement concernés.
2. Recontrôler les avis encore ouverts d’après leur dernier état dans le corpus : notamment SuperPDP, les rubriques Welyb en cours et le suivi de sécurité Divalto. Conserver les reprises déjà annoncées, dont Ciel Données Mobiles résolu le 19 novembre. Les maintenances Divalto annoncées le 19 restent séparées de l’incident. Les anciens messages Esker retirés restent à qualifier avec leur historique ; le retrait d’un message ne clôt pas automatiquement l’avis.
3. Vérifier les dates : début réel nullable, premier signalement, publication de résolution, dernière mise à jour et date de notre contrôle. Un intervalle entre notifications n’est pas une durée de panne.
4. Distinguer facturation électronique (`pa`), application (`publisher_service`) dépendance (`upstream`) service connecté (`connected_service`) et logiciel hors annuaire PA (`ecosystem_service`). Une revendication utilise `verification: reported_claim` et `status: unknown`. Le rattachement à une PA exige sa propre source ; un incident chez un partenaire ne démontre pas une atteinte à la PA.
5. Ajouter les faits relus aux sources et au corpus, conserver les incertitudes et mettre à jour les contrôles de livraison. Exécuter `npm run build` et `npm run mcp:smoke`, puis vérifier les surfaces modifiées.
6. Signaler seulement une information utile : nouvel incident confirmé, évolution importante, résolution ou nouveau défaut de veille nécessitant une action. Un défaut inchangé ne produit pas une nouvelle alerte quotidienne. Les notifications relayées suffisamment documentées sont publiées avec leur attribution et leur niveau de confirmation, même sans flux automatique.

Les notifications privées, espaces clients et données de facturation restent hors du périmètre. Aucune disponibilité ou garantie de sécurité ne découle d’un flux vide.

## Résultats historiques au 16 septembre

- Douze avis supplémentaires relus : WeInvoice (2), Spendesk (4), Dokapi (1), Invopop (2), MyUnisoft (2), Tungsten (1). Les perturbations d’application et de support conservent leur périmètre.
- SAP : le bulletin primaire CERTFR-2026-AVI-1134 du 8 septembre décrit des vulnérabilités. Il est présenté séparément des incidents.
- blgCloud : la notification primaire du 10 août décrit une attaque de juillet. Les articles de septembre concernant un client restent à recouper ; ils ne déplacent pas l’attaque en septembre.
- Welyb / AGIRIS CONNECT : notification de fuite détectée le 1er septembre, relayée par [FrenchBreaches le 15 septembre](https://frenchbreaches.com/alertes/welyb-agiris-mu2m3x9bh33cfsst2bl), désormais publiée. Confirmation directe de l’éditeur à obtenir. Elle figure dans la fiche Cecurity au titre du [service connecté documenté par Welyb](https://support.welyb.fr/connecter-welyb-avec-la-pa-efacture-cecurity). L’impact sur la PA et les factures reste non établi.
- Deux avis de disponibilité [publiés par Welyb](https://support.welyb.fr/statut-plateforme) sont ajoutés : raccordement de nouveaux dossiers eFacture perturbé le 14 septembre ; consultation des factures XML rétablie après une difficulté depuis le 4 septembre. Pour ce second avis, la publication et la résolution sont non datées ; la consultation du 16 septembre est conservée séparément. L’ancien avis de connexion clos, parmi les entrées de juillet, ne clôt pas celui du 14 septembre.
- La règle antérieure écartait le signalement Welyb du journal tout en le conservant dans les notes. Cette omission éditoriale est corrigée : un flux automatique est un moyen de collecte, jamais une condition de publication. Les recherches et publications manuelles complètent les flux. Le nombre de sources automatiques reste 26 et la fréquence quotidienne reste inchangée.
- Accent Rouge / Odoo : article du 5 septembre sur une instance cliente. Notification primaire et périmètre d’hébergement à confirmer ; aucune compromission de l’opérateur PA déduite.
- Faux rapprochements exclus : Intesa Sanpaolo / In.Te.S.A., Sage Publishing / Sage, Compleo Charging / Symtrax, OneUp Sales / OneUp, ESI Group / ESI-GROUPE.
- Avis anciens exclus de la période : notamment Avalara et Esker (2025), Cegid et Cegedim (février 2026), Axonaut et Accenture (juin/juillet 2026).
- Anciens flux Pagero et Sovos : redirection vers `inactive.rss`. Le flux racine Tungsten renvoie 404 ; le flux Europe, explicitement lié depuis la page régionale, est utilisé et vérifié à sa place.
- Pages dynamiques DocuWare et Iopole : historique incomplet dans l’extraction. Odoo : extraction mêlant événements anciens et exemples. Aucun avis de septembre inventé à partir de ces pages.

## Rédaction

Présenter le fait observé, le service concerné et l’information à obtenir. Éviter les séries de négations, les slogans en phrases miroirs et les constructions répétées « ce qui… », « ce que… ». Les réserves portent sur une source précise, pas sur une déclaration générique répétée partout.

## Actualisation du 20 septembre

Voir `docs/revue-pa-2026-09-20.md` pour les ajouts, corrections, exclusions et empreintes de collecte. Le flux Docoon Invoice remplace celui de Docoon Messaging. La correction Oh Dear rétablit SuperPDP après les échecs du 18 au 20 septembre ; le contrôle local collecte 26 sources sur 26. La fréquence quotidienne et le nombre de sources sont conservés.

## Actualisation du 23 septembre

Voir `docs/revue-pa-2026-09-23.md` : annuaire stable, contact Shine corrigé, huit avis ajoutés et états des avis ouverts révisés. La collecte ponctuelle réussit pour 26 sources sur 26. Les recherches nominatives du 20 conservent leurs dates ; les recherches ciblées et lectures du 23 ont leur propre archive.

## Actualisation du 30 septembre

Voir `docs/revue-pa-2026-09-30.md` : listes DGFiP inchangées, neuf avis ajoutés, résolutions Spendesk et Welyb intégrées. Le corpus comporte 46 avis. La date de première observation permet de présenter l’avis Welyb/jefacture.com sans lui inventer une date de publication. La revue de sécurité reste ciblée et conserve les qualifications précédentes.

## Complément du 1er octobre

Voir `docs/revue-vosfactures-2026-10-01.md`. La notification Factuali reproduite par Fuites Infos et le communiqué officiel Fakturownia permettent de publier l’alerte VosFactures. Le corpus contient 47 avis, dont cinq de sécurité. Les autres plateformes gardent leurs dates de contrôle propres.

## Complément du 20 octobre 2026

Les 155 recherches nominatives sont terminées après autorisation d’utiliser le web classique. Le corpus comprend 83 avis, dont 77 de disponibilité et six de sécurité. Sage eFacture et SPS Fulfillment sont ajoutés au périmètre application des éditeurs ; les traitements SPS sont annoncés normaux. La collecte quotidienne passe à 27 sources, sans appel à un modèle : validation réelle 27/27 et file précédente conservée. Voir le [complément documenté](complement-recherche-2026-10-20.md) et les archives qui y sont reliées.

## Revue du 22 octobre 2026

Les 155 recherches nominatives et les 27 sources sont relues. Le journal contient 88 avis, dont 82 de disponibilité et six de sécurité. Les mesures préventives PHP chez @GP et la perturbation ERE chez AR24 sont publiées en disponibilité avec leur périmètre. Deux avis Pagero de septembre sont retrouvés, sans déplacement de leurs dates d’origine. Le contrôle DGFiP est bloqué par une page de maintenance ; le snapshot valide du 20 est conservé. Voir [la revue et ses preuves](revue-pa-2026-10-22.md).

## Revue du 1er novembre 2026

La liste officielle redevient accessible : 155 PA, dix dossiers en attente, Swile ajouté et DocProcess conservé en historique. La recherche porte sur les 155 acteurs courants et DocProcess. Le corpus réunit 119 avis, dont 113 de disponibilité et six de sécurité. Veryswing passe du flux Atom disparu à sa page d’historique ; le CERT-FR accepte son nouveau domaine officiel avec www. Les origines, chemins et dates restent contrôlés. Swile rejoint la collecte quotidienne, portant le registre à 28 sources, sans modèle ni changement de fréquence. Les erreurs d’acquisition restent des échecs de collecte, sans attribution de panne à une PA. Voir [la revue et ses preuves](revue-pa-2026-11-01.md).


## Revue du 16 novembre 2026

La liste officielle conserve 159 PA et six dossiers en attente. Basikon est daté du 9 novembre et son contact est corrigé. Le journal atteint 150 avis : 142 de disponibilité et huit de sécurité. Les ajouts comprennent six rattrapages Cecurity et la confirmation Maileva publiée le 15 novembre, classée hors annuaire PA. Le RSS fulll, lié depuis le site officiel, rejoint le registre après validation : 250 notifications regroupées en 22 avis, sans changement de fréquence. Les chemins anglais Better Stack conservent les contrôles d’origine, de format, de date et de XML. La couverture par PA est dédoublonnée lors du raccordement d’un flux à une source déjà revue manuellement.

## Revue du 18 novembre 2026

Les 159 PA sont recherchées ; les listes DGFiP restent identiques au 16, avec six dossiers en attente. Quatre fiches sont complétées et le journal atteint 161 avis : 151 de disponibilité et dix de sécurité. Les onze ajouts comprennent trois historiques AGENA, deux rubriques Welyb déjà observées le 16, ainsi que Divalto et ConsonanceWeb. Divalto confirme une cyberattaque sur ses services SaaS et annonce leur reprise sous surveillance le 18 à 15 h 50 Paris ; le raccordement Docoon est documenté séparément. ConsonanceWeb confirme un accès dans une réponse relayée, avec application non nommée : l’avis reste hors rattachement PA, malgré le partenariat EsaLink d’une autre offre identifiée. Le suivi AIFE conserve la reprise des échanges VosFactures du 2 octobre au soir, précisée par une réponse gouvernementale publiée le 3 novembre.

La collecte existante réussit sur 30 sources. Deux RSS AGENA validés séparément portent le registre à 32 lectures quotidiennes couvrant 30 PA et le CERT-FR, sans modèle ni changement de cadence. La revue des huit avis de sécurité antérieurs conserve leurs qualifications. Les dates opérationnelles, les publications et notre observation restent séparées dans les [archives et le rapport](revue-pa-2026-11-18.md).

## Revue du 24 novembre 2026

Les 159 PA courantes et LegalInvoice sont recherchées : 174 requêtes dans les trois lots et cinq sur EY, soit 179 au total. L’annuaire compte 159 PA et cinq dossiers en attente ; EY rejoint les agréées avec la date du 19 novembre, LegalInvoice passe en historique et MySupply apparaît sous le nom Inexchange ApS. Sept fiches sont complétées, notamment les conditions Tiime du 20 novembre, les notes Sellsy et jefacture.com et les déclarations de déploiement ou d’hébergement.

Le journal atteint 170 avis : 160 de disponibilité et dix de sécurité. Les neuf ajouts comprennent les avis Pennylane, Spendesk, fulll, Cecurity, Welyb et un rattrapage Medius du 13 novembre. Sage clôt Ciel Données Mobiles le 19 ; Welyb corrige les thèmes Espace Pro le 23. Le communiqué Maileva modifié le 19 distingue 20 000 entreprises clientes et les 22 millions de destinataires cités dans sa version précédente. Le planning Divalto du 19 reste une maintenance séparée du suivi de sécurité. L’avertissement conditionnel SRCI sur Microsoft 365 entre dans la couverture manuelle, avec Medius, sans ajout au compteur de sécurité.

La collecte réussit sur les 32 sources enregistrées, couvrant 30 PA et le CERT-FR ; cadence quotidienne et absence d’appel à un modèle sont conservées. Les premières observations issues du relevé quotidien restent distinctes de l’ajout éditorial au journal le 24. La couverture comporte 46 fiches, avec leurs limites propres. Le détail des ajouts, des dates, des exclusions et des empreintes figure dans le [rapport et ses archives](revue-pa-2026-11-24.md).

## Revue du 2 décembre 2026

Les deux listes DGFiP restent identiques au 24 novembre. La recherche couvre 159 PA agréées et cinq dossiers en attente. Le journal compte désormais 178 avis, dont 167 de disponibilité et 11 de sécurité. Les avis macompta.fr associent le communiqué de l’éditeur à un signalement FrenchBreaches explicitement non confirmé, dans un seul dossier. Sia Habitat complète le dossier Maileva. Deux rétablissements Welyb sont documentés.

Veryswing renvoie un historique glissant vide. La collecte le reconnaît et réussit sur 32 sources. Les autres formats inconnus restent signalés comme échecs. Les [sources et décisions](revue-pa-2026-12-02.md) sont archivées.
