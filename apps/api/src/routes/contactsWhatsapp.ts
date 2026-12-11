import { Hono } from "hono";
import { contactsWhatsapp, createDb } from "@asofaso/db";
import { asc, eq } from "drizzle-orm";
import { exigerRole } from "../middleware/roles";
import { consignerAudit } from "../lib/audit";
import type { Env, Variables } from "../types";

const contactsWhatsappRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

const exigerEcriture = exigerRole("admin_web", "Administrateur");

contactsWhatsappRouter.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const seulementActifs = c.req.query("tous") !== "1";
  const lignes = await db.select().from(contactsWhatsapp).orderBy(asc(contactsWhatsapp.ordreAffichage));
  const resultats = seulementActifs ? lignes.filter((ct) => ct.actif) : lignes;
  return c.json({ resultats });
});

contactsWhatsappRouter.post("/", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const body = await c.req
    .json<{ nom?: string; fonction?: string; numero?: string; messagePrerempli?: string; ordreAffichage?: number }>()
    .catch(() => ({}) as Record<string, never>);
  if (!body.nom?.trim() || !body.numero?.trim()) return c.json({ erreur: "Nom et numéro WhatsApp sont requis." }, 400);
  if (!/^\d{8,15}$/.test(body.numero.trim())) {
    return c.json({ erreur: "Le numéro doit être au format international, sans espace ni signe +." }, 400);
  }

  const db = createDb(c.env.DB);
  const maintenant = new Date().toISOString();
  const insertion = await db
    .insert(contactsWhatsapp)
    .values({
      nom: body.nom.trim(),
      fonction: body.fonction?.trim() || null,
      numero: body.numero.trim(),
      messagePrerempli: body.messagePrerempli ?? null,
      ordreAffichage: body.ordreAffichage ?? 0,
      creeLe: maintenant,
    })
    .returning();

  await consignerAudit(c.env.DB, {
    utilisateurId: utilisateur.id,
    action: "site.contact_whatsapp_creer",
    cible: `contact_whatsapp:${insertion[0]!.id}`,
    details: { nom: body.nom },
  });

  return c.json(insertion[0], 201);
});

contactsWhatsappRouter.put("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));
  const body = await c.req
    .json<{ nom?: string; fonction?: string | null; numero?: string; messagePrerempli?: string | null; ordreAffichage?: number; actif?: boolean }>()
    .catch(() => ({}) as Record<string, never>);

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(contactsWhatsapp).where(eq(contactsWhatsapp.id, id)).limit(1))[0];
  if (!existant) return c.json({ erreur: "Contact introuvable." }, 404);

  if (body.numero !== undefined && !/^\d{8,15}$/.test(body.numero.trim())) {
    return c.json({ erreur: "Le numéro doit être au format international, sans espace ni signe +." }, 400);
  }

  const maj: Record<string, unknown> = {};
  if (body.nom !== undefined) maj.nom = body.nom;
  if (body.fonction !== undefined) maj.fonction = body.fonction;
  if (body.numero !== undefined) maj.numero = body.numero.trim();
  if (body.messagePrerempli !== undefined) maj.messagePrerempli = body.messagePrerempli;
  if (body.ordreAffichage !== undefined) maj.ordreAffichage = body.ordreAffichage;
  if (body.actif !== undefined) maj.actif = body.actif;

  await db.update(contactsWhatsapp).set(maj).where(eq(contactsWhatsapp.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "site.contact_whatsapp_modifier", cible: `contact_whatsapp:${id}`, details: maj });

  const apres = (await db.select().from(contactsWhatsapp).where(eq(contactsWhatsapp.id, id)).limit(1))[0];
  return c.json(apres);
});

contactsWhatsappRouter.delete("/:id", exigerEcriture, async (c) => {
  const utilisateur = c.get("utilisateur")!;
  const id = Number(c.req.param("id"));

  const db = createDb(c.env.DB);
  const existant = (await db.select().from(contactsWhatsapp).where(eq(contactsWhatsapp.id, id)).limit(1))[0];
  if (!existant) return c.json({ erreur: "Contact introuvable." }, 404);

  await db.delete(contactsWhatsapp).where(eq(contactsWhatsapp.id, id));
  await consignerAudit(c.env.DB, { utilisateurId: utilisateur.id, action: "site.contact_whatsapp_supprimer", cible: `contact_whatsapp:${id}` });

  return c.json({ ok: true });
});

export default contactsWhatsappRouter;
