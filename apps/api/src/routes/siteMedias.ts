import { Hono } from "hono";
import { exigerRole } from "../middleware/roles";
import type { Env, Variables } from "../types";

const siteMediasRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

const exigerEcriture = exigerRole("admin_web", "Administrateur");

function assainirNomFichier(nom: string): string {
  const base = nom.replace(/[^a-zA-Z0-9.-]/g, "_");
  return base.slice(-100) || "fichier";
}

const TAILLE_MAX_VIDEO_OCTETS = 80 * 1024 * 1024; // 80 Mo : large pour une vidéo de présentation, reste raisonnable pour un upload depuis l'admin.

// Upload d'une photo (dirigeant, réalisation, actualité) ou d'une vidéo
// (présentation d'accueil) : renvoie le chemin R2 à enregistrer dans la
// ressource concernée.
siteMediasRouter.post("/", exigerEcriture, async (c) => {
  const body = await c.req.parseBody();
  const fichier = body.fichier;
  if (!(fichier instanceof File) || fichier.size === 0) return c.json({ erreur: "Fichier requis." }, 400);
  const estImage = fichier.type.startsWith("image/");
  const estVideo = fichier.type.startsWith("video/");
  if (!estImage && !estVideo) return c.json({ erreur: "Seules les images et les vidéos sont acceptées." }, 400);
  if (estVideo && fichier.size > TAILLE_MAX_VIDEO_OCTETS) {
    return c.json({ erreur: `Vidéo trop lourde (max ${TAILLE_MAX_VIDEO_OCTETS / (1024 * 1024)} Mo).` }, 400);
  }

  const chemin = `${Date.now()}-${assainirNomFichier(fichier.name)}`;
  await c.env.MEDIAS_SITE.put(chemin, await fichier.arrayBuffer(), { httpMetadata: { contentType: fichier.type } });

  return c.json({ chemin }, 201);
});

/**
 * Analyse un en-tête `Range: bytes=...` (RFC 7233, formes `début-fin`,
 * `début-` et `-suffixe`) — on le fait nous-mêmes plutôt que de confier la
 * chaîne brute à R2 : en local (Miniflare), l'objet renvoyé n'échote pas
 * correctement son `range` effectif (observé : toujours "actif" même sans
 * en-tête, et des bornes `NaN`), donc on calcule et on garde nos propres
 * nombres de bout en bout.
 */
function analyserPlage(enteteRange: string, tailleTotale: number): { offset: number; length: number } | null {
  const correspondance = /^bytes=(\d*)-(\d*)$/.exec(enteteRange.trim());
  if (!correspondance) return null;
  const [, debutTxt, finTxt] = correspondance;
  if (debutTxt === "" && finTxt === "") return null;

  let debut: number;
  let fin: number;
  if (debutTxt === "") {
    const nbDerniersOctets = Number(finTxt);
    debut = Math.max(0, tailleTotale - nbDerniersOctets);
    fin = tailleTotale - 1;
  } else {
    debut = Number(debutTxt);
    fin = finTxt === "" ? tailleTotale - 1 : Number(finTxt);
  }

  if (!Number.isFinite(debut) || !Number.isFinite(fin) || debut > fin || debut >= tailleTotale) return null;
  fin = Math.min(fin, tailleTotale - 1);
  return { offset: debut, length: fin - debut + 1 };
}

// Lecture publique, sans session : les photos et vidéos du site vitrine sont
// publiques par nature, mises en cache longuement côté navigateur/CDN. Les
// chemins générés par l'upload ci-dessus sont toujours un seul segment (pas
// de sous-dossier), donc un simple paramètre suffit ici.
siteMediasRouter.get("/:chemin", async (c) => {
  const chemin = c.req.param("chemin");
  const meta = await c.env.MEDIAS_SITE.head(chemin);
  if (!meta) return c.json({ erreur: "Média introuvable." }, 404);

  // Le CORP "cross-origin" (nécessaire pour que le site public, sur une autre
  // origine, puisse afficher ces médias en <img>/<video>) est posé par le
  // middleware dédié dans apps/api/src/index.ts, avant le secureHeaders() global.
  const headersBase: Record<string, string> = {
    "Content-Type": meta.httpMetadata?.contentType || "application/octet-stream",
    "Cache-Control": "public, max-age=31536000, immutable",
    "Accept-Ranges": "bytes",
  };

  // Vidéo : le navigateur a besoin des requêtes par plage (Range) pour avancer
  // dans la lecture sans tout retélécharger — sans ça, seule la lecture
  // depuis le tout début fonctionne, impossible d'avancer la barre de lecture.
  const enteteRange = c.req.header("range");
  const plage = enteteRange ? analyserPlage(enteteRange, meta.size) : null;
  if (enteteRange && !plage) {
    return new Response(null, { status: 416, headers: { ...headersBase, "Content-Range": `bytes */${meta.size}` } });
  }

  const objet = await c.env.MEDIAS_SITE.get(chemin, plage ? { range: plage } : undefined);
  if (!objet) return c.json({ erreur: "Média introuvable." }, 404);

  if (plage) {
    return new Response(objet.body as unknown as BodyInit, {
      status: 206,
      headers: {
        ...headersBase,
        "Content-Range": `bytes ${plage.offset}-${plage.offset + plage.length - 1}/${meta.size}`,
        "Content-Length": String(plage.length),
      },
    });
  }

  return new Response(objet.body as unknown as BodyInit, { headers: { ...headersBase, "Content-Length": String(meta.size) } });
});

export default siteMediasRouter;
