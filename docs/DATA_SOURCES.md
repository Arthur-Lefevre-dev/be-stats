# Découverte des sources de données

**Phases :** 1 — découverte; 2 — ETL et modèle; 5 — carte et géométries  
**Vérifications effectuées le :** 2 décembre 2026  
**Portée :** appels HTTP réels, inspection des réponses et des schémas. Les données retenues sont normalisées dans des fichiers statiques; la vue nationale s'appuie sur ces sorties, tandis que le détail infranational reste incomplet.

## Résumé

| Besoin | Source vérifiée | Couverture observée | Décision / limite |
|---|---|---|---|
| Comptes publics nationaux | Eurostat `gov_10a_main` | Belgique, 1995–2025 pour recettes, dépenses et solde | Source principale pour les séries nationales en SEC 2010. Certaines observations récentes sont provisoires; importées dans `national.json`. |
| Dépenses nationales par fonction | Eurostat `gov_10a_exp` | Belgique, 1995–2024 sur la coupe testée | COFOG disponible; pas de valeur 2025 dans la coupe testée. Les catégories sont hiérarchiques. |
| Dette publique nationale | Eurostat `gov_10dd_edpt1` | Belgique, 1995–2025 | Dette brute consolidée; tester explicitement l'unité avant chaque affichage. |
| Inflation | Eurostat `prc_hicp_aind` | Belgique, indices annuels moyens 1996–2025 au moment du test | Équivalent indicatif en euros de la dernière année complète publiée; pas d'indice 1995 ni 2026 dans la réponse testée. |
| Contexte gouvernemental | CRISP et Wikipédia | Gouvernements fédéraux ayant exercé en 1995–2026 | Sources historiques secondaires, non officielles; partis à la formation et affaires courantes distinguées de l'attribution des dépenses. |
| Population / codes administratifs | Statbel | ZIP population 2024, 2025 et 2026; table NUTS 2027 / LAU 2025 | Fichiers réels et schémas inspectés. Ce ne sont pas des budgets; population détaillée à agréger correctement. |
| Finances locales wallonnes | IWEPS / WalStat | Communes 2013–2024; provinces 2011–2024 sur les séries testées | Cinq séries sont importées, conservées en euros par habitant et séparées des données SEC dans `wallonia-local.json`. |
| Limites cartographiques | Eurostat GISCO + correspondance Statbel | 3 régions, 10 provinces et 581 géométries communales au millésime 2024 | Jointure par code NIS vérifiée; les codes communaux 82003, 82005 et 82039 sont exclus des valeurs 2024 car le périmètre a changé en cours d'année. GISCO impose l'attribution EuroGeographics et un usage non commercial. |
| Budget fédéral | SPF BOSA, fichiers XLSX initiaux et ajustés | Initial 2021–2025, ajusté 2021–2024 par programme | Autres années et tableaux exclus; dernière version législative non garantie pour chaque ligne. |
| Flandre, Bruxelles et budgets fédérés | Catalogues institutionnels repérés, sans flux financier validé | Non établi | Ne pas afficher de chiffres ni étendre les résultats wallons à la Belgique. |

## 1. Eurostat — comptes nationaux

### Indice des prix à la consommation

L'endpoint [Eurostat `prc_hicp_aind`](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_aind?geo=BE&freq=A&unit=INX_A_AVG&coicop=CP00&sinceTimePeriod=1995&lang=FR) a été appelé le 2 décembre 2026. La réponse JSON-stat contient les dimensions `freq`, `unit`, `coicop`, `geo`, `time`, un indice annuel moyen `INX_A_AVG`, `CP00`, `BE`, 30 valeurs pour 1996–2025 et une date `updated` du 6 février 2026. La requête mensuelle testée ne contenait pas non plus de valeurs 2026. La série est mise à jour par `npm run data:update` dans `public/data/inflation.json`; l'indice de l'année non publiée n'est pas extrapolé. Les modalités de réutilisation sont celles d'Eurostat à confirmer comme pour les autres séries. La fréquence des observations est annuelle; la fréquence des révisions n'a pas été établie.

### Gouvernements fédéraux

Le [CRISP](https://www.crisp.be/fr/content/12-gouvernements-nationaux-et-federaux-depuis-1944) publie les gouvernements et des fiches de composition. Sa liste porte aussi des dates de démission qui ne signifient pas nécessairement la fin des affaires courantes. La [liste historique de Wikipédia](https://fr.wikipedia.org/wiki/Liste_des_gouvernements_de_la_Belgique) a été consultée pour recouper les partis et les périodes d'affaires courantes. Ces deux sources sont secondaires et non officielles. La chronologie du site est une transcription limitée à 1995–2026, vérifiée le 2 décembre 2026, non actualisée automatiquement; elle doit être revue lors d'un changement gouvernemental. Les partis affichés sont ceux à la formation, sans prétendre détailler tous les changements de composition. Aucun montant ne provient de ces sources; les données financières restent issues d'Eurostat. Leurs conditions de réutilisation respectives doivent être vérifiées avant redistribution.

Les appels ci-dessous ont renvoyé HTTP 200 et des réponses JSON-stat 2.0. Les noms des dimensions et les valeurs ont été vérifiés dans la réponse.

| Série / endpoint testé | Filtres vérifiés | Unité et couverture obtenue | Mise à jour publiée par l'API |
|---|---|---|---|
| [`gov_10a_main` — recettes](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_main?geo=BE&freq=A&unit=MIO_EUR&na_item=TR&sector=S13&sinceTimePeriod=1995) | `geo=BE`, `freq=A`, `sector=S13`, `na_item=TR` | 31 observations annuelles, 1995–2025, millions d'euros | 2026-10-21 11:00 +02:00 |
| [`gov_10a_main` — ventilation des recettes](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_main?geo=BE&freq=A&unit=MIO_EUR&sector=S13&sinceTimePeriod=1995&lang=FR) | mêmes dimensions; 36 codes `na_item` de recettes | 1 054 observations, 1995–2025 au total; couverture variable selon le code | 2026-10-21 11:00 +02:00 |
| [`gov_10a_main` — dépenses](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_main?geo=BE&freq=A&unit=MIO_EUR&na_item=TE&sector=S13&sinceTimePeriod=1995) | mêmes dimensions, `na_item=TE` | 31 observations annuelles, 1995–2025, millions d'euros | 2026-10-21 11:00 +02:00 |
| [`gov_10a_main` — solde](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_main?geo=BE&freq=A&unit=MIO_EUR&na_item=B9&sector=S13&sinceTimePeriod=1995) | mêmes dimensions, `na_item=B9` | 31 observations annuelles, 1995–2025; indicateur ESA de capacité/besoin de financement | 2026-10-21 11:00 +02:00 |
| [`gov_10dd_edpt1` — dette brute consolidée](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10dd_edpt1?geo=BE&freq=A&unit=MIO_EUR&na_item=GD&sector=S13&sinceTimePeriod=1995) | `geo=BE`, `freq=A`, `sector=S13`, `na_item=GD` | 31 observations annuelles, 1995–2025, millions d'euros | 2026-10-21 11:00 +02:00 |
| [`gov_10dd_edpt1` — dette en % du PIB](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10dd_edpt1?geo=BE&freq=A&unit=PC_GDP&na_item=GD&sector=S13&sinceTimePeriod=1995) | même indicateur avec `unit=PC_GDP` | Appel accepté; unité en pourcentage du PIB. La série devra être revalidée lors de son intégration. | 2026-10-21 11:00 +02:00 |
| [`gov_10a_exp` — COFOG, total](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_exp?geo=BE&freq=A&unit=MIO_EUR&na_item=TE&sector=S13&cofog99=TOTAL&sinceTimePeriod=1995) | `cofog99=TOTAL`; dimension COFOG de 80 codes dans la réponse | 30 valeurs, 1995–2024; 2024 porte le statut `p` (provisoire). Aucune valeur 2025 dans cette coupe. Un exemple effectivement retourné : 335 287,9 millions d'euros pour 2024. | 2026-10-21 23:00 +02:00 |
| [`gov_10a_exp` — exemple COFOG GF01](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_exp?geo=BE&freq=A&unit=MIO_EUR&na_item=TE&sector=S13&cofog99=GF01&sinceTimePeriod=1995) | `cofog99=GF01` (« services généraux des administrations publiques ») | 1995–2024 dans la réponse; 2024 provisoire | 2026-10-21 23:00 +02:00 |

`gov_10a_main` renvoie les dimensions `freq`, `unit`, `sector`, `na_item`, `geo`, `time`. `gov_10a_exp` ajoute `cofog99`. Les réponses indiquent les dimensions, libellés, codes, valeurs et statuts d'observation; le champ `updated` fournit la date de mise à jour. Pour les agrégats, le statut `p` est présent sur l'observation 2025 dans la réponse testée. Les statuts d'observation sont conservés à l'import. Les libellés français sont demandés avec `lang=FR`, paramètre vérifié sur l'API.

Le 3 décembre 2026, la coupe complète `gov_10a_main` a été interrogée et les dimensions, libellés et valeurs inspectés. La ventilation affichée utilise les transactions SEC `P11_P12_P131`, `D2REC`, `D39REC`, `D4REC`, `D5REC`, `D61REC`, `D7REC`, `D9REC` et une sélection de leurs détails, conformément aux [métadonnées Eurostat](https://ec.europa.eu/eurostat/cache/metadata/en/gov_10a_main_esms.htm). En 2024, les huit montants totalisent 308 088,3 millions d'euros, comme `TR`; des écarts d'arrondi sont possibles. Les libellés FR, EN et DE sont récupérés auprès d'Eurostat; les libellés néerlandais sont des traductions du site. La sélection des détails n'est pas nécessairement exhaustive. Les montants négatifs et les observations manquantes sont conservés tels quels. L'ETL actualise cette extraction séparément dans `public/data/revenue.json`.

Pour les libellés COFOG, les mêmes dimensions et codes ont aussi été vérifiés avec `lang=EN` et `lang=DE` (HTTP 200); le paramètre `lang=NL` a renvoyé HTTP 400 (`Invalid value for 'wsLanguage'`). L'ETL conserve les libellés français de la série et ajoute les traductions anglaises et allemandes à la table de catégories. En néerlandais, les sous-fonctions utilisent donc le libellé français disponible; les principales fonctions ont un libellé d'interface néerlandais. Cette limite est signalée dans l'interface et devra être levée avant de prétendre à une localisation complète des catégories.

### Géographie et périmètre

- La géographie nationale `BE` fonctionne.
- Des requêtes testées sur `BE1`, `BE2` et `BE3` dans `gov_10a_main` ont renvoyé une dimension géographique vide. Les séries testées ne fournissent donc pas de comptes par région, province ou commune.
- Les secteurs ESA `S1311` (administration centrale), `S1312` (administrations d'États fédérés), `S1313` (administrations locales) et `S1314` (sécurité sociale) renvoient des valeurs pour la Belgique, mais ne créent pas une ventilation territoriale infranationale.
- `S13` désigne l'ensemble des administrations publiques. Il s'agit de comptes nationaux selon le SEC 2010, pas d'une somme des budgets votés par chaque institution.
- Pour COFOG, `TOTAL` et les fonctions/sous-fonctions appartiennent à une même hiérarchie. Ne jamais additionner simultanément le total, ses fonctions et leurs sous-fonctions.

**Licence :** les réponses JSON testées ne comportent pas de champ de licence propre à la série. L'API est officielle, mais la réutilisation doit conserver l'attribution Eurostat et ses conditions doivent être confirmées avant publication; ne pas déduire une licence d'un champ absent.

### Intégration phase 2

Le pipeline appelle les séries `TR`, `TE`, `B9`, `GD` et la coupe COFOG complète pour `BE`, `S13`, fréquence annuelle et depuis 1995. Les valeurs en millions d'euros sont converties en euros; les cellules absentes restent absentes. Le fichier inclut une ligne par observation disponible, son code source, son statut et sa date de mise à jour.

## 2. Statbel — population et codes administratifs

### Population par commune

- Page officielle : [Population par lieu de résidence, nationalité, état civil, âge et sexe](https://statbel.fgov.be/en/open-data/population-place-residence-nationality-marital-status-age-and-sex-14).
- ZIP 2026 testé : [TF_SOC_POP_STRUCT_2026.zip](https://statbel.fgov.be/sites/default/files/files/opendata/bevolking%20naar%20woonplaats%2C%20nationaliteit%20burgelijke%20staat%20%2C%20leeftijd%20en%20geslacht/TF_SOC_POP_STRUCT_2026.zip), HTTP 200, archive ZIP; fichier texte interne de 104 151 550 octets.
- Les mêmes fichiers 2025 et 2024 ont également renvoyé HTTP 200. La couverture historique antérieure à 2024 n'a pas été établie pendant cette phase.
- Format observé : texte délimité par `|`, avec 21 colonnes. Champs inspectés : code REFNIS de la commune, noms NL/FR, codes et noms d'arrondissement/province/région, sexe, nationalité, état civil, âge et population.
- La période annoncée pour le jeu testé est 2026. La série est ventilée par plusieurs dimensions démographiques : le total communal n'est pas une ligne à prendre sans contrôle; l'agrégation des catégories devra être validée pour éviter tout double comptage.
- Statbel indique que ses données ouvertes sont réutilisables sous [CC BY 4.0](https://statbel.fgov.be/en/cc-40). La page générale annonce une publication de nouveaux jeux; les fichiers de population testés sont annuels.

### Correspondance géographique

- Page officielle : [Codes NUTS 2027](https://statbel.fgov.be/en/open-data/nuts-codes-2027).
- [Fichier ZIP `TU_COM_NUTS-2027_LAU-2025`](https://statbel.fgov.be/sites/default/files/files/opendata/Nuts/TU_COM_NUTS-2027_LAU-2025.zip) testé en HTTP 200. L'archive contient un fichier texte `|`-délimité avec les champs `CD_LAU`, `CD_MUNTY_REFNIS`, les libellés DE/EN/FR/NL, les dates de validité et le niveau.
- 919 lignes de données inspectées, avec niveaux 1 à 4 et dates de validité; le niveau 4 relie les unités LAU à des codes REFNIS. Les lignes incluent des variantes temporelles : leur nombre n'est pas le nombre de communes actuelles.
- Les exemples inspectés relient `CD_LAU=BE31` au code NIS de la province 20002 et `CD_LAU=25005` au code NIS 25005 de Beauvechain. Les dates de validité sont utilisées; le nom n'est jamais une clé de jointure.
- La table est une correspondance de codes, pas un fichier de polygones. Sa version est NUTS 2027 / LAU 2025; l'alignement avec les séries financières et les limites d'une année donnée doit rester explicite.
- Licence : CC BY 4.0 selon les conditions générales des données ouvertes Statbel.

### Géométries cartographiques intégrées

Statbel ne fournit pas de géométrie dans la table de correspondance. Les géométries utilisées sont les fichiers Eurostat GISCO suivants; les réponses complètes ont été téléchargées et inspectées par le pipeline :

- [LAU GeoJSON 2024](https://gisco-services.ec.europa.eu/distribution/v2/lau/geojson/LAU_RG_01M_2024_4326.geojson) : GeoJSON européen d'environ 150 Mo, CRS EPSG:4326, propriétés vérifiées `GISCO_ID`, `CNTR_CODE`, `LAU_NAME` et `YEAR`. Pour la Belgique, le suffixe de `GISCO_ID` (ex. `BE_25005`) correspond au code NIS contrôlé avec Statbel. Le résultat local contient 581 formes communales.
- [NUTS GeoJSON 2024](https://gisco-services.ec.europa.eu/distribution/v2/nuts/geojson/NUTS_RG_01M_2024_4326.geojson) : propriétés vérifiées `NUTS_ID`, `LEVL_CODE` et `CNTR_CODE`; jointure avec `CD_LAU` de Statbel. Le fichier produit contient trois régions et dix provinces. La zone NUTS2 `BE10` n'est pas une province et n'a pas de code NIS dans le crosswalk; elle est écartée, tandis que Bruxelles reste affichée au niveau NUTS1.
- Le parseur GeoJSON lit les flux en continu; les géométries simplifiées sont générées avec `npm run map:geometry:update` dans `public/data/belgium-admin-2024.geojson` et `public/data/belgium-municipalities-2024.geojson`.
- Le fichier LAU 2025 à l'URL conventionnelle testée a renvoyé HTTP 404. Les limites affichées sont donc explicitement millésimées 2024.
- La table Statbel indique que `82003` (Bastogne) et `82005` (Bertogne) sont valides jusqu'au 1er décembre 2024, puis que `82039` (Bastogne) entre en vigueur le 2 décembre 2024. Les observations IWEPS 2024 existent pour ces trois codes. Comme les comptes couvrent l'année entière et que la compatibilité des périmètres n'est pas établie, les trois codes sont déclarés non cartographiables pour 2024. 82039 n'a pas de forme GISCO 2024; les anciennes formes 82003 et 82005 ne reçoivent pas les valeurs d'un périmètre non vérifié.
- Conditions GISCO vérifiées sur la [page officielle des données géographiques](https://ec.europa.eu/eurostat/web/gisco/geodata) : usage non commercial uniquement et attribution visible « © EuroGeographics pour les limites administratives ». Cette mention est affichée sur la carte. Le fond raster [OpenStreetMap](https://tile.openstreetmap.org/{z}/{x}/{y}.png) affiche son attribution sur la carte; les données OpenStreetMap sont sous licence ODbL.

## 3. Wallonie — comptes locaux IWEPS / WalStat

La page [Open Data de WalStat](https://walstat.iweps.be/walstat.php?action=open-data) documente un catalogue DCAT-RDF, une API machine à machine avec formats CSV et JSON, et des liens de données générés à la demande. Elle indique que le catalogue est actualisé deux fois par an (fin juin et fin décembre).

- Catalogue effectivement téléchargé : [DCAT-RDF WalStat](https://opendata.iweps.be/statdcat-ap/walstat), HTTP 200, environ 4,16 Mo, 821 entrées `dcat:Dataset`.
- L'API documentée suit `/api/data/{type}/{indicateur}/{options}`. Options annoncées : commune `com`, province `provinces`, code INS/REFNIS `ins=...`, et période `period=all` ou `period=last`.
- API et schéma vérifiés : [recettes ordinaires communales, JSON](https://opendata.iweps.be/api/data/json/811500_1/com+period=all). Réponse HTTP 200, tableau JSON de lignes `{ ins, type_entite, entite, periode, valeur }`.
- L'entrée de catalogue `811500-1` porte le titre « Compte des communes : recettes ordinaires », l'unité `euro(s)/habitant` et la date de modification `2026-03-18`. Une valeur de cette série est donc un montant par habitant, pas le total des recettes de la commune.
- Sur la requête testée, les lignes couvrent les années 2013–2024, 263 codes d'entités et 3 155 observations. La présence de 263 codes reflète des codes distincts sur la période; cela ne signifie pas 263 communes actuelles ni une série sans lacune.
- Les séries testées pour les recettes/dépenses provinciales (`811502_1`, `811503_1`) renvoient 70 observations, cinq entités provinciales et les années 2011–2024. L'unité catalogue des exemples examinés est également l'euro par habitant.
- Le catalogue contient des séries de recettes/dépenses ordinaires, extraordinaires et globales pour communes, provinces et CPAS, ainsi que des indicateurs de dettes pour communes et CPAS. Chaque indicateur doit être interrogé et documenté séparément avant intégration.

Les descriptions IWEPS précisent que les dépenses se basent sur les imputations comptables à l'exercice global (montants effectivement dépensés, non engagements) et que les recettes suivent les droits nets constatés. Ce périmètre n'est pas équivalent aux comptes SEC 2010 d'Eurostat. Les communes, provinces et CPAS sont des entités séparées; leurs montants ne doivent pas être additionnés sans traiter les transferts entre administrations.

**Licence :** le catalogue DCAT déclare CC0 au niveau du catalogue. L'entrée de série consultée ne déclare pas de licence individuelle. Ne pas étendre automatiquement la licence du catalogue à toutes les données distribuées; obtenir confirmation pour les séries avant redistribution.

### Intégration phase 2

Les indicateurs importés sont les recettes ordinaires communales (`811500-1`), dépenses ordinaires communales (`811501-1`), recettes ordinaires provinciales (`811502-1`), dépenses ordinaires provinciales (`811503-1`) et dette globale communale (`811506-0`). Chaque endpoint et l'unité euro par habitant ont été vérifiés avant intégration. Les entrées « non disponible » sont rapportées dans le journal ETL et omises; elles ne deviennent jamais zéro.

Les références générées comprennent uniquement les entités observées et un parent interne « Région wallonne ». La relation commune → province et l'inventaire des entités sans observation ne sont pas fournis par ces réponses; ils ne sont pas inférés. Les libellés normalisés sont actuellement en français uniquement. La population Statbel n'est pas encore importée : l'agrégation des catégories démographiques doit être validée avant d'en publier un total.

### Intégration cartographique phase 5

`npm run data:update` produit également `public/data/wallonia-map.json`, une extraction compacte des observations locales en euros par habitant et des métadonnées de source. `npm run map:geometry:update` produit séparément les couches GISCO simplifiées et une liste de codes communaux dont les périmètres ne sont pas cartographiables pour l'année entière. La carte ne joint que sur les codes NIS; les unités sans géométrie ou sans correspondance administrative stable sont comptées et affichées comme non cartographiées. La carte communale est limitée à 2024 faute de table validée de succession historique; les années historiques des séries provinciales restent accessibles, avec le millésime géométrique fixe 2024.

### Pages d'entités et explorateur phase 6

Les pages `/region/{niCode}`, `/province/{niCode}` et `/commune/{niCode}` sont générées depuis les couches GISCO 2024 et les correspondances de codes documentées ci-dessus. Les observations WalStat sont jointes par code NIS uniquement. Les routes communales excluent les codes 82003, 82005 et 82039 et n'exposent financièrement que 2024; les pages régionales ne prétendent pas disposer de séries régionales. Les comparaisons communales portent uniquement sur les communes de la même province, l'année et l'indicateur sélectionnés en euros par habitant. Les observations provinciales publiées peuvent être comparées entre elles, et une commune peut être mise en regard de l'observation publiée de sa province, sans calculer d'agrégat depuis les communes.

L'explorateur télécharge `national.json` ou `wallonia-local.json` selon le périmètre choisi et valide chaque fichier avec le schéma `NormalizedDataset`. Ses filtres restent dans l'URL; les exports contiennent uniquement les observations filtrées et conservent l'unité, la base comptable, l'URL de source et les dates. Il ne fusionne pas les comptes SEC nationaux avec la comptabilité locale et n'ajoute pas les pages sans données aux résultats comme des zéros.

## 4. Modèle et fichiers produits en phase 2

- `NormalizedObservation` conserve l'entité, le code REFNIS lorsqu'il est disponible, l'année, le flux, le code et libellé de catégorie, l'unité, le montant ou montant par habitant, la source, l'URL, le millésime et la base comptable.
- Les montants nationaux sont convertis en euros (`amountEUR`); WalStat demeure en euros par habitant (`perCapitaEUR`). Le schéma exige exactement une de ces deux valeurs.
- Les tables de référence `entities` et `categories` dédupliquent les entités et catégories effectivement observées. Les catégories nationales COFOG ont des libellés `fr`, `en` et `de`; l'API testée ne fournit pas de libellés `nl`. Les catégories IWEPS restent libellées en français.
- `npm run data:update` produit `public/data/national.json`, `public/data/wallonia-local.json` et `public/data/data-update-report.json`. Le rapport contient compteurs d'observations absentes et erreurs de téléchargement/validation. Une erreur de source ou de validation empêche la publication des JSON de données pour ce lancement.
- Les réponses sont validées par Zod; les normaliseurs sont testés par Vitest. Le fichier de rapport donne la date de génération, les sources et leurs dates de mise à jour; la date d'extraction ne remplace pas la date de mise à jour publiée par la source.

## 5. Autres sources examinées

| Source | Vérification réalisée | Résultat et statut |
|---|---|---|
| [NBB — statistiques](https://www.nbb.be/en/statistics) | Page officielle HTTP 200; elle renvoie vers le [Stat Data Explorer](https://dataexplorer.nbb.be/?lc=en&pg=0), page HTTP 200. `stat.nbb.be` n'a pas répondu lors du test. | Explorer NBB repéré, mais aucune série/API de comptes publics n'a été interrogée. Eurostat reste la source nationale validée pour cette phase. |
| [Datavindplaats Vlaanderen](https://www.vlaanderen.be/datavindplaats) | Page et catalogue HTTP 200. L'ancien portail [VODAP](https://opendata.vlaanderen.be/) indique qu'il a été déplacé vers Datavindplaats. L'ancien endpoint CKAN `/api/3/action/package_search` a renvoyé 404. | Aucun jeu de comptes communaux n'a encore été validé par appel de données; ne pas considérer l'ancien endpoint comme une API active. |
| [WalStat](https://walstat.iweps.be/walstat.php?action=open-data) | Catalogue et séries financières testés (voir section 3). | Source locale wallonne validée, mais pas une source nationale homogène. |
| [Datastore Brussels](https://datastore.brussels/) | Portail HTTP 200; page d'application monopage. | Aucun endpoint ni schéma de finances communales n'a été validé. |
| [data.gov.be](https://data.gov.be/) | Page d'accueil HTTP 200; route CKAN `/api/3/action/package_search?q=budget` testée et renvoyant 404. | Aucun jeu budgétaire ou endpoint fédéral exploitable n'a été confirmé. |
| Budgets des Régions et Communautés | Pas d'API/fichier budgétaire avec schéma et période validés lors de cette phase. | À rechercher avant toute visualisation de budgets votés ou de détails par programme/département. |

### Budget fédéral — découverte complémentaire du 3 décembre 2026

Le SPF BOSA publie les budgets [initiaux](https://bosa.belgium.be/fr/themes/budget-et-comptabilite/budget-federal/chiffres-et-analyse/budget-initial) et [ajustés](https://bosa.belgium.be/fr/themes/budget-et-comptabilite/budget-federal/chiffres-et-analyse/budget-ajuste), avec des fichiers XLSX annoncés comme versions approuvées. Les liens XLSX des dépenses initiales et ajustées 2023–2026 ont été téléchargés et inspectés. Les années 2019 et 2020 comprennent des crédits provisoires : elles ne doivent pas être présentées comme des budgets annuels ordinaires.

Le fichier [initial 2024](https://bosa.belgium.be/sites/default/files/content/documents/Expenses_Cycle_INI_2024.xlsx) et le fichier [ajusté 2024](https://bosa.belgium.be/sites/default/files/content/documents/2024%20CB%20D%C3%A9penses.xlsx) comportent une feuille `BudgetOnline` : les colonnes identifient notamment l'année, la section, la division, le programme, l'activité, l'allocation de base et deux montants `2024 CE/VK` et `2024 CL/VeK`. La [Chambre](https://www.lachambre.be/FLWB/PDF/55/3647/55K3647045.pdf), page 115, présente les crédits en milliers d'euros; la ligne liste civile 2024 de 14 896 correspond au fichier initial. Le fichier ajusté donne 9 334 590 pour le programme 01.35.1, également présent dans le [texte du deuxième ajustement adopté en commission](https://www.lachambre.be/FLWB/PDF/56/0450/56K0450003.pdf), page 13. Ces contrôles ponctuels ne valident pas tous les programmes ni l'agrégation.

Les fichiers 2025 ajusté et 2026 utilisent une autre structure (`Data_SMB`, `Lexique`), avec plusieurs colonnes de calcul et étapes budgétaires; leur interprétation finale n'est pas encore validée. La date `RefDate` des lignes ne doit pas être assimilée à la date d'adoption ou de mise à jour du fichier. Le calendrier de publication et les conditions de réutilisation des fichiers ne sont pas précisés dans les réponses examinées.

Les crédits d'engagement et de liquidation sont distincts et ne s'additionnent pas. Le budget fédéral et ses tableaux ont un périmètre différent des comptes SEC S13 de l'ensemble des administrations publiques; ils ne constituent pas les dépenses effectivement constatées. Selon les [explications de BOSA](https://bosa.belgium.be/fr/themes/budget-et-comptabilite/budget-federal/quelques-notions-de-base/lire-un-tableau-budgetaire), l'autorisation législative porte sur les programmes et le budget comprend aussi des tableaux autres que les crédits départementaux.

L'ETL importe les fichiers initiaux 2021–2025 et ajustés 2021–2024. Les sources et dates de modification propres à chaque fichier sont enregistrées dans `federal-budget.json` et affichées dans le tableau. Les initiales 2021 et 2022 utilisent les feuilles `expense 2021` et `expense 2022`, aux en-têtes différents et sans colonne de lettre d'allocation; les autres fichiers intégrés utilisent `BudgetOnline`, dont les phases et cycles sont vérifiés individuellement. Les deux colonnes de crédits sont en milliers d'euros. En 2021 et 2022, les allocations d'intérêts de dette à court terme comprennent des montants négatifs, conservés tels que publiés.

L'ETL somme, par code de programme, les allocations présentes pour chaque type de crédit, sans ajouter les autres tableaux. Il vérifie la structure, l'année de chaque ligne, les identifiants, les types de crédits, les montants et les doublons. Les exemples 2024 ci-dessus ont été recoupés mais toutes les lignes et la correspondance avec le dernier changement législatif ne sont pas certifiées. Le fichier source contient des caractères déjà altérés et des libellés manquants; ils ne sont pas inventés. Le champ HTTP `Last-Modified` décrit la modification du fichier sur le serveur et non la date du vote.

Les liens XLSX 2017–2020 du catalogue initial pointent vers un ancien hôte de préproduction inaccessible lors du test du 3 décembre 2026; les chemins homonymes testés sur le site actuel pour 2017 et 2018 renvoient 404. Pour 2019 et 2020, BOSA liste en outre des tranches de crédits provisoires, qui ne sont pas assimilables sans étude à un budget annuel. Les fichiers ajustés 2025 et 2026 et l'initial 2026 comportent une structure `Data_SMB` différente et ne sont pas encore intégrés : les colonnes d'étapes et la correspondance avec les autorisations votées doivent être vérifiées. Avant 2017, le catalogue BOSA consulté ne fournit pas de fichier annuel correspondant; cela ne prouve pas qu'aucune autre archive officielle n'existe.

## 6. Lacunes et règles de publication

| Lacune | Conséquence pour le produit |
|---|---|
| Finances locales vérifiées uniquement pour la Wallonie; absence de série comparable confirmée pour la Flandre et Bruxelles. | La carte nationale communale, les classements Belgique entière et les comparaisons entre Régions ne sont pas réalisables honnêtement avec ces seules sources. Afficher « données indisponibles », jamais zéro. |
| Les séries IWEPS testées sont en euros par habitant et s'appuient sur les comptes locaux; les séries Eurostat relèvent du SEC 2010. | Ne pas les mélanger dans une même série ni les additionner. Documenter unité, entité, base comptable et source pour chaque vue. |
| Budget fédéral initial limité à 2021–2025 et ajusté à 2021–2024; pas de jeux fédérés par programme validés. | Ne pas extrapoler aux autres années, versions ou tableaux; version législative exacte de chaque ligne non garantie. |
| Eurostat COFOG est disponible jusqu'en 2024 sur la coupe testée, tandis que recettes/dépenses agrégées et dette atteignent 2025. | Les graphiques doivent exposer la dernière année réellement disponible par indicateur, sans aligner artificiellement les séries. |
| Population Statbel détaillée; historiques vérifiés seulement pour les fichiers 2024–2026. | Valider l'agrégation des catégories et la couverture historique avant de calculer des montants par habitant sur longue période. |
| Aucun jeu officiel de correspondance commune ↔ code postal n'a été validé. | La recherche cartographique utilise le nom officiel et le code NIS uniquement; pas de recherche par code postal. |
| Les limites GISCO sont au millésime 2024, tandis que le crosswalk Statbel est NUTS 2027 / LAU 2025; les codes 82003/82005 sont remplacés par 82039 en décembre 2024. | Les jointures sont faites par code NIS et validité; les observations 2024 des trois codes sont exclues de la carte, signalées à l'utilisateur et documentées. Aucune correspondance par nom ni report sur une ancienne géométrie n'est supposé. La carte communale reste limitée à 2024. |
| Licences individuelles absentes des réponses Eurostat testées et de l'entrée IWEPS examinée. | Conserver attribution et URLs; confirmer les conditions de réutilisation avant republication des données transformées. |
| Les comptes locaux peuvent inclure des transferts entre commune, province, CPAS et autres pouvoirs publics. | Aucun total « Belgique » ne peut être calculé en sommant les montants locaux bruts; cela risquerait le double comptage et ne constituerait pas une consolidation SEC. |

### Conséquence pour la phase suivante

La base de données nationale peut partir des agrégats Eurostat et des fonctions COFOG, sous réserve de préserver les statuts provisoires et la disponibilité propre à chaque indicateur. WalStat alimente la carte uniquement pour ses indicateurs, unités, périodes et entités wallonnes. La carte financière couvrant toutes les communes belges, le budget institutionnel détaillé et la consolidation infra-nationale restent bloqués tant que des sources officielles comparables n'ont pas été validées.
