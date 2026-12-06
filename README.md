# ASOFASO — jalon M0 (fondations)

Application de gestion pour l'association ASOFASO. Voir `Prompt application ASOFASO.md` (dossier `claude_lecture/faso`) pour le cahier des charges complet.

## Contenu de ce jalon

- `packages/core` — règles de calcul des cotisations (section 4), module pur, testé avec Vitest.
- `packages/db` — schéma D1 (Drizzle), migrations, seed de démonstration.
- `packages/shared` — rôles et matrice des droits, partagés par l'API et le web.
- `apps/api` — Worker Hono : authentification par code à usage unique, rôles, paramètres, journal d'audit, préférences d'affichage.
- `apps/web` — React + Vite + Tailwind : connexion, coquille applicative par rôle, écran Paramètres.

Aucune valeur réelle (IBAN, Wero, e-mail) n'est utilisée : les coordonnées de paiement sont des placeholders modifiables depuis l'écran Paramètres, et le code de connexion est seulement affiché dans la console du serveur (jamais envoyé par e-mail tant qu'aucun fournisseur n'est explicitement activé).

## Lancer en local

```bash
npm install

# Base de données locale (D1 simulé par wrangler, aucun compte Cloudflare requis)
npm run db:generate --workspace=@asofaso/db        # régénère les migrations si le schéma change
cd apps/api
npx wrangler d1 migrations apply asofaso-db --local
npx wrangler d1 execute asofaso-db --local --file=../../packages/db/seed.sql

# Terminal 1 — API (port 8787)
npm run dev --workspace=@asofaso/api

# Terminal 2 — Web (port 5173, proxy /api -> 8787)
npm run dev --workspace=@asofaso/web
```

Ouvrez http://localhost:5173. Connectez-vous avec `admin@asofaso.local` (rôle Administrateur) ou `tresorier@asofaso.local` (rôle Trésorier) : le code à 6 chiffres s'affiche dans le terminal de l'API (`[simulation e-mail] Code de connexion pour … : ######`).

## Tests

```bash
npm run test --workspace=@asofaso/core
```

30 tests couvrent les règles de la section 4 (mois de référence, mois dus, restes, retard, niveaux de relance, statuts, trop-perçu) avec des dates fixes.

## Test de charge et diagnostics (jalon M10)

```bash
npm run charge   # génère 5 000 comptes / 500 000 paiements dans scripts/charge/charge.sqlite3 (jamais les données réelles) et mesure les écrans principaux
cd apps/api
npx wrangler d1 execute asofaso-db --local --file=../../packages/db/diagnostic.generated.sql   # applique le rapport (--remote en production)
```

Le rapport est ensuite visible dans l'application sur `/diagnostics` (Administrateur), avec les seuils du plan gratuit Cloudflare.

## Déploiement (à faire ensemble, pas encore lancé)

`apps/api/wrangler.toml` contient un `database_id` placeholder, valable uniquement en local. Avant tout déploiement réel :

1. `wrangler login`
2. `wrangler d1 create asofaso-db --jurisdiction=eu` puis remplacer `database_id` dans `wrangler.toml` par celui retourné.
3. `wrangler d1 migrations apply asofaso-db --remote`
4. Configurer les vraies valeurs dans l'écran Paramètres (IBAN, Wero, tarifs) depuis l'application une fois déployée — ne jamais les committer dans le dépôt.
5. `wrangler deploy` (apps/api), puis déploiement des assets statiques du front (jalon ultérieur : assets combinés dans le même Worker).

Rien n'est déployé ni envoyé réellement à ce stade.
