import { Hono } from "hono";
import { exigerRole } from "../middleware/roles";
import type { Env, Variables } from "../types";

const siteMediasRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

const exigerEcriture = exigerRole("admin_web", "Administrateur");

function assainirNomFichier(nom: string): string {
  const base = nom.replace(/[^a-zA-Z0-9.-]/g, "_");
  return base.slice(-100) || "fichier";
}

// Upload d'une photo (dirigeant, réalisation, actualité) : renvoie le chemin
// R2 à enregistrer dans `photoCheminR2` de la ressource concernée.
siteMediasRouter.post("/", exigerEcriture, async (c) => {
  const body = await c.req.parseBody();
  const fichier = body.fichier;
  if (!(fichier instanceof File) || fichier.size === 0) return c.json({ erreur: "Fichier requis." }, 400);
  if (!fichier.type.startsWith("image/")) return c.json({ erreur: "Seules les images sont acceptées." }, 400);

  const chemin = `${Date.now()}-${assainirNomFichier(fichier.name)}`;
  await c.env.MEDIAS_SITE.put(chemin, await fichier.arrayBuffer(), { httpMetadata: { contentType: fichier.type } });

  return c.json({ chemin }, 201);
});

// Lecture publique, sans session : les photos du site vitrine sont publiques
// par nature, mises en cache longuement côté navigateur/CDN. Les chemins
// générés par l'upload ci-dessus sont toujours un seul segment (pas de
// sous-dossier), donc un simple paramètre suffit ici.
siteMediasRouter.get("/:chemin", async (c) => {
  const chemin = c.req.param("chemin");
  const objet = await c.env.MEDIAS_SITE.get(chemin);
  if (!objet) return c.json({ erreur: "Média introuvable." }, 404);

  // Le CORP "cross-origin" (nécessaire pour que le site public, sur une autre
  // origine, puisse afficher ces images en <img>) est posé par le middleware
  // dédié dans apps/api/src/index.ts, avant le secureHeaders() global.
  return new Response(objet.body as unknown as BodyInit, {
    headers: {
      "Content-Type": objet.httpMetadata?.contentType || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
});

export default siteMediasRouter;
