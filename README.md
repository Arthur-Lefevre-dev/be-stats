# Dépenses publiques de la Belgique

Site Next.js multilingue pour explorer les recettes, dépenses, soldes et dettes publiés par des sources officielles. Les comptes nationaux et les séries locales sont présentés séparément; les données absentes ne sont jamais remplacées par zéro.

## Prérequis

- Node.js 22 ou version compatible avec Next.js 16
- npm

## Installation et commandes

```bash
npm ci
npm run dev
```

Le site de développement est disponible sur `http://localhost:3000`.

| Commande | Description |
| --- | --- |
| `npm test` | Exécute les tests Vitest |
| `npm run typecheck` | Vérifie les types TypeScript |
| `npm run build` | Valide et pré-génère les pages Next.js |
| `npm run start` | Sert la compilation de production |
| `npm run data:update` | Récupère, valide et normalise les données officielles |
| `npm run budget:update` | Actualise séparément les budgets fédéraux intégrés |
| `npm run map:geometry:update` | Met à jour les géométries selon le script de données |

`data:update` nécessite un accès réseau. En cas d’échec de source ou de validation, la commande termine en erreur et écrit son rapport dans `public/data/data-update-report.json`. Les fichiers de données ne sont écrits qu’après validation des réponses nécessaires.

## Données et limites

Les observations normalisées et les géométries utilisées par les pages sont conservées dans `public/data/`. L’explorateur charge un jeu à la fois; la carte charge ses composants et séries locales uniquement sur la page concernée.

Les indicateurs nationaux Eurostat (SEC 2010) et les séries locales IWEPS/WalStat (comptabilité budgétaire locale) n’ont pas le même périmètre ni la même unité et ne sont pas additionnés. La couverture locale vérifiée ne concerne que certaines communes et provinces wallonnes. Lire [les sources et leur couverture](./docs/DATA_SOURCES.md) et [la méthodologie et ses limites](./docs/METHODOLOGY.md) avant de comparer des valeurs.

Le budget fédéral présente les crédits initiaux 2021–2025 et ajustés 2021–2024 par programme, à partir des fichiers BOSA. Les crédits d'engagement et de liquidation ne s'additionnent pas; ils ne sont ni les dépenses réalisées ni les comptes SEC nationaux. Les autres années, versions et tableaux budgétaires ne sont pas encore intégrés.

## Architecture

- `src/app/[locale]/` : routes localisées et pages pré-générées
- `src/components/` : graphiques, carte, explorateur et fiches d’entités
- `src/data/` : schémas, normalisation, référentiels et agrégations
- `scripts/` : collecte, validation et génération des fichiers statiques
- `messages/` : traductions FR, NL, EN et DE
- `public/data/` : données normalisées et géométries servies au site
- `docs/` : documentation des sources et de la méthode

L’état des filtres est conservé dans les paramètres URL afin de partager les vues. Les graphiques disposent d’un tableau de données complémentaire; les exports incluent l’unité, la base comptable et les métadonnées de source.

L'équivalent corrigé de l'inflation utilise les indices annuels IPCH d'Eurostat et la dernière année civile complète publiée; l'indice 2026 n'est pas inventé s'il est indisponible. Les partis des gouvernements fédéraux constituent un contexte historique non officiel, vérifié manuellement et distinct des comptes nationaux.

## Déploiement

Le projet utilise le routage App Router de Next.js. Pour Vercel, importer le dépôt et conserver les commandes de build par défaut (`npm run build`). Pour Netlify, choisir le runtime/intégration Next.js pris en charge par la plateforme et utiliser `npm run build`; ne pas publier directement le dossier `.next` comme un site HTML autonome.

Le workflow [Update public finance data](./.github/workflows/update-data.yml) peut aussi être lancé manuellement. Il actualise les fichiers `public/data/` depuis les endpoints configurés et ouvre ou met à jour une pull request pour examen. Il s’exécute également une fois par mois; les dates de mise à jour des sources restent affichées individuellement sur le site. Autoriser les pull requests créées par GitHub Actions dans les paramètres du dépôt si cette option est désactivée.

