import { Hono } from "hono";
import {
  comptes as comptesTable,
  createDb,
  diagnosticsRapports,
  journalAudit,
  notifications as notificationsTable,
  paiements as paiementsTable,
  recus as recusTable,
} from "@asofaso/db";
import { count, desc } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import type { Env, Variables } from "../types";

const diagnosticsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

// Diagnostics et capacité (section 10, jalon M10) : réservé à l'Administrateur,
// comme les Paramètres — c'est de l'exploitation technique, pas un domaine métier.
diagnosticsRouter.use("*", exigerRole("Administrateur"));

diagnosticsRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);

  const dernier = (await db.select().from(diagnosticsRapports).orderBy(desc(diagnosticsRapports.id)).limit(1))[0];
  let rapport: unknown = null;
  if (dernier) {
    try {
      rapport = JSON.parse(dernier.resultatsJson);
    } catch {
      rapport = null;
    }
  }

  const [nbComptes] = await db.select({ n: count() }).from(comptesTable);
  const [nbPaiements] = await db.select({ n: count() }).from(paiementsTable);
  const [nbRecus] = await db.select({ n: count() }).from(recusTable);
  const [nbNotifications] = await db.select({ n: count() }).from(notificationsTable);
  const [nbAudit] = await db.select({ n: count() }).from(journalAudit);

  // R2 réel (fonctionne en local comme en production — contrairement aux
  // compteurs de requêtes/jour, qui exigent les Analytics du compte Cloudflare
  // réel et ne sont donc pas disponibles ici).
  let r2Octets = 0;
  let r2Nombre = 0;
  try {
    let curseur: string | undefined;
    do {
      const page = await c.env.RECUS.list(curseur ? { cursor: curseur } : {});
      for (const objet of page.objects) r2Octets += objet.size;
      r2Nombre += page.objects.length;
      curseur = page.truncated ? page.cursor : undefined;
    } while (curseur);
  } catch {
    // Bucket vide ou binding indisponible en local sans run préalable : non bloquant.
  }

  return c.json({
    rapport,
    rapportDateExecution: dernier?.creeLe ?? null,
    donneesReelles: {
      nbComptes: nbComptes?.n ?? 0,
      nbPaiements: nbPaiements?.n ?? 0,
      nbRecus: nbRecus?.n ?? 0,
      nbNotifications: nbNotifications?.n ?? 0,
      nbAudit: nbAudit?.n ?? 0,
      r2Octets,
      r2Nombre,
    },
  });
});

export default diagnosticsRouter;
