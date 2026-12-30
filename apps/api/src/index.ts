import { Hono } from "hono";
import { cors } from "hono/cors";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";
import { sessionMiddleware } from "./middleware/session";
import { sessionMembreMiddleware } from "./middleware/sessionMembre";
import auth from "./routes/auth";
import membreRouter from "./routes/membre";
import moi from "./routes/moi";
import parametres from "./routes/parametres";
import audit from "./routes/audit";
import preferences from "./routes/preferences";
import importRouter from "./routes/import";
import comptesRouter from "./routes/comptes";
import paiementsRouter from "./routes/paiements";
import tableauDeBordRouter from "./routes/tableauDeBord";
import exportsRouter from "./routes/exports";
import relancesRouter from "./routes/relances";
import recusRouter from "./routes/recus";
import recusAnnuelsRouter from "./routes/recusAnnuels";
import notificationsRouter from "./routes/notifications";
import diagnosticsRouter from "./routes/diagnostics";
import dossiersDecesRouter from "./routes/dossiersDeces";
import assembleesRouter from "./routes/assemblees";
import cagnottesRouter from "./routes/cagnottes";
import demandesPersonnesRouter from "./routes/demandesPersonnes";
import demandesDocumentsRouter from "./routes/demandesDocuments";
import utilisateursRouter from "./routes/utilisateurs";
import annoncesRouter from "./routes/annonces";
import pushRouter from "./routes/push";
import relevesRouter from "./routes/releves";
import dependantsRouter from "./routes/dependants";
import ageLimiteFamilleRouter from "./routes/ageLimiteFamille";
import tresorerieRouter from "./routes/tresorerie";
import navCompteursRouter from "./routes/navCompteurs";
import dirigeantsRouter from "./routes/dirigeants";
import missionsRouter from "./routes/missions";
import realisationsRouter from "./routes/realisations";
import sadaqasRouter from "./routes/sadaqas";
import actualitesRouter from "./routes/actualites";
import contactsWhatsappRouter from "./routes/contactsWhatsapp";
import demandesAdhesionRouter from "./routes/demandesAdhesion";
import siteMediasRouter from "./routes/siteMedias";
import parametresSiteRouter from "./routes/parametresSite";
import { createDb } from "@asofaso/db";
import { genererResumeQuotidien } from "./lib/notifications";
import { envoyerRecusAnnuelsSiEcheance } from "./lib/recus";
import type { Env, Variables } from "./types";

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

// "http://localhost:3000" : apps/site (Next.js) en dev local.
// "https://asofaso-site.touresoumailou19.workers.dev" : apps/site déployé
// (Cloudflare Workers, via @opennextjs/cloudflare) — à remplacer si un
// domaine personnalisé est branché par la suite.
const ORIGINES_AUTORISEES = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:8787",
  "http://localhost:3000",
  "https://asofaso-site.touresoumailou19.workers.dev",
];

// Médias publics du site vitrine : CORP assoupli AVANT le secureHeaders() global
// (CORP "same-origin" par défaut) pour que le site public, sur une autre origine,
// puisse afficher ces images en <img> — sans ça le navigateur les bloque silencieusement.
app.use("/api/site/medias/*", secureHeaders({ crossOriginResourcePolicy: "cross-origin" }));
app.use("*", secureHeaders());
app.use("/api/*", cors({ origin: ORIGINES_AUTORISEES, credentials: true }));
app.use("/api/*", csrf({ origin: ORIGINES_AUTORISEES }));
app.use("/api/*", sessionMiddleware);
app.use("/api/membre/*", sessionMembreMiddleware);

app.get("/api/sante", (c) => c.json({ ok: true, heure: new Date().toISOString() }));

app.route("/api/auth", auth);
app.route("/api/membre", membreRouter);
app.route("/api/moi", moi);
app.route("/api/parametres", parametres);
app.route("/api/audit", audit);
app.route("/api/preferences", preferences);
app.route("/api/import", importRouter);
app.route("/api/comptes", comptesRouter);
app.route("/api/paiements", paiementsRouter);
app.route("/api/tableau-de-bord", tableauDeBordRouter);
app.route("/api/exports", exportsRouter);
app.route("/api/relances", relancesRouter);
app.route("/api/recus", recusRouter);
app.route("/api/recus-annuels", recusAnnuelsRouter);
app.route("/api/notifications", notificationsRouter);
app.route("/api/diagnostics", diagnosticsRouter);
app.route("/api/dossiers-deces", dossiersDecesRouter);
app.route("/api/assemblees", assembleesRouter);
app.route("/api/cagnottes", cagnottesRouter);
app.route("/api/demandes-personnes", demandesPersonnesRouter);
app.route("/api/demandes-documents", demandesDocumentsRouter);
app.route("/api/utilisateurs", utilisateursRouter);
app.route("/api/annonces", annoncesRouter);
app.route("/api/push-abonnement", pushRouter);
app.route("/api/releves", relevesRouter);
app.route("/api/dependants", dependantsRouter);
app.route("/api/age-limite-famille", ageLimiteFamilleRouter);
app.route("/api/tresorerie", tresorerieRouter);
app.route("/api/nav-compteurs", navCompteursRouter);

// Site vitrine public ASOFASO (refonte site.md) : lecture publique du contenu,
// écriture réservée au rôle admin_web (et à l'Administrateur).
app.route("/api/site/dirigeants", dirigeantsRouter);
app.route("/api/site/missions", missionsRouter);
app.route("/api/site/realisations", realisationsRouter);
app.route("/api/site/sadaqas", sadaqasRouter);
app.route("/api/site/actualites", actualitesRouter);
app.route("/api/site/contacts-whatsapp", contactsWhatsappRouter);
app.route("/api/site/demandes-adhesion", demandesAdhesionRouter);
app.route("/api/site/medias", siteMediasRouter);
app.route("/api/site/parametres", parametresSiteRouter);

// Sert le front (apps/web, build Vite) depuis le même Worker : les fichiers
// statiques qui existent sont servis directement par Cloudflare avant même
// d'atteindre ce code ; ce qui reste (routes côté client type /comptes/123)
// retombe ici et reçoit index.html pour laisser React Router prendre le relais.
// `index.html` ne doit jamais être mis en cache (par le navigateur ou par le
// edge Cloudflare) : sinon un déploiement réussi peut rester invisible pour
// des visiteurs qui reçoivent une copie périmée pointant vers un ancien
// bundle JS (bug constaté le 12/12/2026 : CF-Cache-Status: HIT servait encore
// l'ancien index.html bien après un nouveau déploiement). Voir aussi le
// `_headers` dans apps/web/public, qui vise le même objectif pour les
// requêtes servies directement par Cloudflare sans passer par ce code.
function sansCache(reponse: Response): Response {
  const headers = new Headers(reponse.headers);
  headers.set("Cache-Control", "no-store");
  // `Cache-Control` seul ne suffit pas toujours à empêcher le cache Cloudflare
  // (constaté : CF-Cache-Status restait "HIT" malgré "no-store"). `CDN-Cache-Control`
  // cible spécifiquement la mise en cache côté edge Cloudflare, en plus du navigateur.
  headers.set("CDN-Cache-Control", "no-store");
  return new Response(reponse.body, { status: reponse.status, statusText: reponse.statusText, headers });
}

app.get("*", async (c) => {
  const reponse = await c.env.ASSETS.fetch(c.req.raw);
  if (reponse.status === 404) {
    const page = await c.env.ASSETS.fetch(new URL("/index.html", c.req.url).href);
    // Les en-têtes d'une réponse obtenue via un sous-fetch (binding ASSETS) sont
    // immuables : secureHeaders() ci-dessus plante sinon en tentant de les
    // compléter. sansCache() reconstruit une réponse avec des en-têtes modifiables.
    return sansCache(page);
  }
  if (reponse.headers.get("content-type")?.includes("text/html")) {
    return sansCache(reponse);
  }
  return reponse;
});

// TEMPORAIRE (diagnostic) : affiche la vraie erreur au lieu du 500 générique
// de Cloudflare — à retirer une fois le bug de routage des assets résolu.
app.onError((err, c) => {
  return c.text(`DEBUG-ERROR: ${err instanceof Error ? `${err.name}: ${err.message}\n${err.stack}` : String(err)}`, 500);
});

export default {
  fetch: app.fetch,
  // Résumé quotidien (section 4) : comptes à relancer, remises à déposer,
  // espèces âgées — voir apps/api/src/lib/notifications.ts. Horaire en UTC
  // (06:00 UTC ≈ 07:00/08:00 à Paris selon l'heure d'été ou d'hiver, non
  // corrigé ici) ; wrangler.toml porte l'horaire réel.
  async scheduled(_event: ScheduledEvent, env: Env) {
    const db = createDb(env.DB);
    await genererResumeQuotidien(db, env.DB, env);
    // Reçus annuels de cotisations (date d'échéance configurable, cf. Paramètres) :
    // n'agit qu'une fois la date atteinte, jamais plus d'une fois par an.
    await envoyerRecusAnnuelsSiEcheance(env, db, env.DB);
  },
};
