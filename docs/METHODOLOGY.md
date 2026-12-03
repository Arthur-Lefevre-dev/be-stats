# Méthodologie et limites

Cette page distingue les périmètres et bases comptables utilisés sur le site. Les séries ne sont pas additionnées lorsqu'elles ne sont pas comparables ou consolidées.

## Comptes nationaux

Les indicateurs nationaux proviennent d'Eurostat et couvrent le secteur consolidé des administrations publiques belge (S13) selon le SEC 2010. Les recettes, dépenses, solde et dette ne sont pas des budgets votés par institution. Les dépenses COFOG forment une hiérarchie : ne pas additionner un total à ses catégories ou sous-catégories. Les statuts provisoires et années réellement disponibles restent attachés aux observations.

Les explications simplifiées du graphique COFOG sont fondées sur la [classification des Nations unies](https://unstats.un.org/unsd/publication/SeriesM/SeriesM_84E.pdf), pages 39–74, et sur le [manuel Eurostat](https://ec.europa.eu/eurostat/web/products-manuals-and-guidelines/-/ks-gq-19-010). Elles décrivent le périmètre des catégories, pas la composition détaillée des dépenses belges. Toutes les fonctions et sous-fonctions présentes dans les données disposent d'une explication en français, néerlandais, anglais et allemand.

Les recettes sont ventilées par nature économique SEC à partir de `gov_10a_main`, pas par fonction COFOG ni par destination des fonds. La sélection de sous-catégories n'est pas toujours exhaustive; ne pas additionner une catégorie et ses détails. Les montants négatifs sont conservés, et les barres représentent leur valeur absolue. Les montants ou détails non publiés ne sont pas remplacés par zéro. Les définitions et codes proviennent des [métadonnées Eurostat](https://ec.europa.eu/eurostat/cache/metadata/en/gov_10a_main_esms.htm).

## Inflation et contexte gouvernemental

L'équivalent en euros constants est calculé par `montant × indice moyen annuel IPCH belge de l'année de référence / indice moyen annuel de l'année d'origine`. La référence est l'année civile complète la plus récente pour laquelle Eurostat publie un indice. L'indice 2026 n'était pas disponible lors de la vérification; 1995 n'a pas d'indice dans la série testée. Les valeurs manquantes ne sont pas estimées. L'IPCH mesure les prix à la consommation et ne constitue pas un indice des coûts publics; l'application d'une moyenne annuelle à la dette, qui est un stock en fin d'année, est une approximation. Les graphiques restent en euros courants.

Le contexte gouvernemental couvre les gouvernements fédéraux présents pendant l'année, y compris les affaires courantes. Les partis sont indiqués à la formation et peuvent avoir changé ensuite. Les sources historiques CRISP et Wikipédia sont secondaires, non officielles; la chronologie est vérifiée manuellement et limitée aux années documentées. Elle ne permet pas d'attribuer les dépenses consolidées S13 d'une année à un seul gouvernement fédéral.

## Budget fédéral

Le site présente les fichiers initiaux 2021–2025 et ajustés 2021–2024 publiés par le SPF BOSA. Chaque ligne de programme additionne les allocations de base présentes dans le fichier, séparément pour les crédits d'engagement et de liquidation, en convertissant les milliers d'euros en euros. Les montants négatifs figurant dans certaines allocations relatives aux intérêts de la dette en 2021 et 2022 sont conservés. L'autorisation législative porte sur les programmes; les autres tableaux du budget général des dépenses ne sont pas inclus. Les deux types de crédits ne doivent pas être additionnés. Le fichier ajusté est identifié comme tel par BOSA, sans prétendre que chaque ligne corresponde nécessairement au dernier changement législatif.

Ces crédits prévus ne constituent pas les dépenses réalisées et leur périmètre fédéral diffère de celui des comptes nationaux SEC S13, qui couvrent l'ensemble des administrations publiques. Le serveur BOSA communique une date de modification du fichier, distincte de la date du vote. Les libellés des sources sont en français et néerlandais; certains caractères sont déjà altérés dans les fichiers. Les autres années et versions ne sont pas encore intégrées. En 2019 et 2020, BOSA présente des crédits provisoires successifs plutôt que des fichiers annuels comparables aux budgets intégrés.

## Comptes locaux

Les séries locales intégrées proviennent d'IWEPS/WalStat et couvrent uniquement des communes et provinces wallonnes :

- recettes ordinaires et dépenses ordinaires des communes;
- recettes ordinaires et dépenses ordinaires des provinces;
- dette globale des communes.

Les montants cartographiés sont ceux publiés en euros par habitant. Les observations communales couvrent 2013–2024 et les observations provinciales testées 2011–2024. Les comptes locaux reposent sur une comptabilité budgétaire locale, différente du SEC 2010. Les dépenses IWEPS examinées correspondent aux imputations de l'exercice global et les recettes aux droits nets constatés. Aucun solde local n'est calculé à partir de ces indicateurs.

Une observation provinciale est une série provinciale publiée par WalStat; elle n'est pas calculée comme moyenne des communes. Les niveaux commune, province, région et pays ne sont pas consolidés entre eux. Les transferts entre commune, province, CPAS et autres pouvoirs publics peuvent créer des doubles comptes : aucun total belge n'est obtenu en additionnant les données locales.

## Carte et codes géographiques

Les géométries proviennent des couches GeoJSON GISCO NUTS et LAU au millésime 2024. Les unités sont jointes par code NIS à la correspondance Statbel NUTS 2027 / LAU 2025 et ses dates de validité; les noms ne servent pas de clé de jointure. Les couches comprennent trois régions, dix provinces et 581 géométries communales belges. Les observations financières locales, elles, ne couvrent que la Wallonie.

Les codes NIS 82003 (Bastogne) et 82005 (Bertogne) cessent d'être valides le 1er décembre 2024; le code 82039 (Bastogne) entre en vigueur le 2 décembre. Le GeoJSON LAU 2024 ne contient pas de géométrie 82039. Les comptes financiers annuels 2024 existent pour ces trois codes, mais leur périmètre sur l'année entière n'est pas établi par les sources intégrées. Les trois codes sont donc explicitement exclus de la choroplèthe et affichés comme non cartographiés. Aucune valeur n'est transférée aux anciennes formes sur la base du nom.

La carte communale est limitée à 2024, car une table de succession historique vérifiée pour les fusions et changements de codes n'est pas disponible. Les séries provinciales peuvent présenter plusieurs années, mais leur fond géographique demeure celui de 2024; la carte n'est pas un atlas historique.

## Valeurs manquantes

Une forme hachurée signifie qu'aucune observation vérifiée n'est disponible pour l'indicateur, l'année et l'entité sélectionnés, ou que la géométrie correspondante manque. Cela ne signifie jamais zéro. Les régions et les provinces sans série financière publiée restent affichées comme indisponibles. La liste des observations sans géométrie est produite à partir des codes effectivement vérifiés et visible sur la carte.

Les métriques de la carte sont des dépenses ordinaires, recettes ordinaires et dette communales/provinciales en euros par habitant selon la disponibilité observée. La dette n'est pas disponible au niveau provincial dans les séries retenues. Il n'y a pas de total communal brut, de solde local ou de dépenses par COFOG sur cette carte.

## Pages d'entités, comparaisons et exports

Les pages des régions, provinces et communes utilisent les codes NIS et les relations parentales des limites administratives; les noms ne servent pas à joindre les observations financières. Les pages régionales sont des repères géographiques et n'affichent pas de série régionale non validée. Les pages communales sont limitées à 2024 en raison des changements de périmètre et de l'absence d'une table de succession historique vérifiée. Les pages provinciales peuvent présenter l'historique effectivement publié par WalStat.

Une commune peut être comparée à plusieurs communes de sa province pour la même année et le même indicateur en euros par habitant, ou mise en regard de l'observation publiée de sa province. Cette observation provinciale n'est pas calculée à partir des communes et l'écart affiché ne constitue pas un classement des budgets. Les comparaisons entre provinces portent sur les séries publiées en euros par habitant; elles ne comparent pas les dépenses totales. Aucun classement selon la taille de population ni montant local recalculé par habitant n'est proposé, car une série de population intégrée et validée n'est pas disponible.

L'explorateur sélectionne séparément les comptes nationaux Eurostat (euros courants, SEC 2010) et les comptes locaux IWEPS/WalStat (euros par habitant, comptabilité locale). Les filtres ne consolident ni ne transforment ces observations. Les exports CSV et JSON conservent le code NIS lorsqu'il existe, l'année, le flux, la catégorie, l'unité, la base comptable, l'URL de source et les dates de mise à jour et d'extraction.

## Sources, dates et licences

Chaque graphique financier affiche un lien vers sa source, la date de mise à jour publiée par celle-ci et la date d'extraction des données. Les dates de mise à jour ne sont pas remplacées par la date de génération du site.

- Les limites GISCO affichent l'attribution « © EuroGeographics pour les limites administratives » et sont utilisées pour un usage non commercial uniquement.
- Le fond de carte raster OpenStreetMap comporte son attribution intégrée; les données OpenStreetMap sont sous ODbL.
- La correspondance ouverte Statbel est publiée sous CC BY 4.0.
- Les données IWEPS sont liées aux pages et endpoints WalStat correspondants; la licence de la série consultée n'est pas déclarée individuellement dans son entrée de catalogue.

Les endpoints, formats, couvertures, fréquences et lacunes par source sont détaillés dans [DATA_SOURCES.md](./DATA_SOURCES.md).
