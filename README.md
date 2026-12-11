# ASOFASO — jalon M0 (fondations)

Application de gestion pour l'association ASOFASO. Voir `Prompt application ASOFASO.md` (dossier `claude_lecture/faso`) pour le cahier des charges complet.

## Contenu de ce jalon

- `packages/core` — règles de calcul des cotisations (section 4), module pur, testé avec Vitest.
- `packages/db` — schéma D1 (Drizzle), migrations, seed de démonstration.
- `packages/shared` — rôles et matrice des droits, partagés par l'API et le web.
- `apps/api` — Worker Hono : authentification par code à usage unique, rôles, paramètres, journal d'audit, préférences d'affichage.
- `apps/web` — React + Vite + Tailwind : connexion, coquille applicative par rôle, écran Paramètres.
- `apps/site` — Next.js : site public vitrine ASOFASO (refonte `claude_lecture/faso/site.md`), consomme en lecture seule les routes publiques `GET /api/site/*` de `apps/api`.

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

## Site public ASOFASO (`apps/site`)

Nouveau rôle personnel `admin_web` : gère uniquement le contenu du site public (dirigeants, missions, réalisations, actualités, contacts WhatsApp, demandes d'adhésion en ligne), sans aucun accès à la plateforme de gestion (comptes, paiements, exports…) — voir `packages/shared/src/roles.ts` et les routes `apps/api/src/routes/{dirigeants,missions,realisations,actualites,contactsWhatsapp,demandesAdhesion,siteMedias}.ts`.

```bash
# Terminal 3 — Site public (port 3000, lit NEXT_PUBLIC_API_BASE_URL dans apps/site/.env.local)
npm run dev --workspace=@asofaso/site
```

Avant un premier déploiement distant, créer le bucket R2 `asofaso-medias-site` depuis le tableau de bord Cloudflare (binding `MEDIAS_SITE` dans `apps/api/wrangler.toml`), et ajouter le domaine réel de `apps/site` à `ORIGINES_AUTORISEES` dans `apps/api/src/index.ts` (actuellement seulement `http://localhost:3000` en dev).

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
