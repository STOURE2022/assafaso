import { Hono } from "hono";
import { createDb, journalAudit, utilisateurs } from "@asofaso/db";
import { desc, eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import type { Env, Variables } from "../types";

const audit = new Hono<{ Bindings: Env; Variables: Variables }>();

audit.use("*", exigerRole("Administrateur"));

audit.get("/", async (c) => {
  const page = Math.max(1, Number(c.req.query("page") ?? "1"));
  const taille = Math.min(100, Math.max(1, Number(c.req.query("taille") ?? "50")));

  const db = createDb(c.env.DB);
  const lignes = await db
    .select({
      id: journalAudit.id,
      action: journalAudit.action,
      cible: journalAudit.cible,
      details: journalAudit.details,
      date: journalAudit.date,
      utilisateurEmail: utilisateurs.email,
      utilisateurNom: utilisateurs.nom,
    })
    .from(journalAudit)
    .leftJoin(utilisateurs, eq(journalAudit.utilisateurId, utilisateurs.id))
    .orderBy(desc(journalAudit.date))
    .limit(taille)
    .offset((page - 1) * taille);

  return c.json({ page, taille, lignes });
});

export default audit;
