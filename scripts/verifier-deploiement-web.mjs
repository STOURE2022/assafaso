// Vérifie qu'après un déploiement, la prod sert bien le build qu'on vient de
// produire localement — et pas un ancien bundle resté en ligne parce que le
// déploiement n'a pas été relancé après le dernier commit (bug du 12/12/2026 :
// le bouton "Retour" de l'écran de connexion restait invisible en prod bien
// après son ajout dans le code, faute de redéploiement).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const URL_PROD = "https://asofaso-api.touresoumailou19.workers.dev/connexion";
const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const INDEX_LOCAL = join(RACINE, "apps/web/dist/index.html");

function extraireBundle(html) {
  const correspondance = html.match(/\/assets\/index-[A-Za-z0-9_-]+\.js/);
  if (!correspondance) throw new Error("Impossible de trouver le script index-*.js dans le HTML.");
  return correspondance[0];
}

const htmlLocal = readFileSync(INDEX_LOCAL, "utf8");
const bundleLocal = extraireBundle(htmlLocal);

const reponse = await fetch(URL_PROD, { cache: "no-store" });
const htmlProd = await reponse.text();
const bundleProd = extraireBundle(htmlProd);

if (bundleLocal !== bundleProd) {
  console.error(
    `❌ Déploiement non pris en compte : la prod sert encore ${bundleProd}, ` +
      `alors que le build local le plus récent est ${bundleLocal}.\n` +
      `   → Relance le déploiement (apps/web doit être rebuildé juste avant \`wrangler deploy\`).`
  );
  process.exit(1);
}

console.log(`✅ Prod à jour : ${bundleProd} est bien le build le plus récent.`);
