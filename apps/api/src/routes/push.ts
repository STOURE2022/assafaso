import { Hono } from "hono";
import { createDb } from "@asofaso/db";
import { enregistrerAbonnementPush, supprimerAbonnementPush, type AbonnementPush } from "../lib/push";
import type { Env, Variables } from "../types";

const push = new Hono<{ Bindings: Env; Variables: Variables }>();

// Clé publique VAPID : non secrète, lue par le frontend (adhérent ou équipe)
// pour `PushManager.subscribe({ applicationServerKey })`. Absente en dev local
// tant qu'elle n'a pas été ajoutée à .dev.vars (voir lib/push.ts).
push.get("/cle-publique", (c) => c.json({ clePublique: c.env.VAPID_PUBLIC_KEY ?? null }));

// Abonnement pour un membre de l'équipe (un par appareil installé).
push.post("/", async (c) => {
  const utilisateur = c.get("utilisateur");
  if (!utilisateur) return c.json({ erreur: "Connexion requise." }, 401);

  const body = await c.req.json<Partial<AbonnementPush>>().catch(() => ({}) as Partial<AbonnementPush>);
  if (!body.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
    return c.json({ erreur: "Abonnement incomplet." }, 400);
  }

  const db = createDb(c.env.DB);
  await enregistrerAbonnementPush(db, { utilisateurId: utilisateur.id }, body as AbonnementPush);
  return c.json({ ok: true });
});

push.delete("/", async (c) => {
  const utilisateur = c.get("utilisateur");
  if (!utilisateur) return c.json({ erreur: "Connexion requise." }, 401);

  const body = await c.req.json<{ endpoint?: string }>().catch(() => ({}) as { endpoint?: string });
  if (!body.endpoint) return c.json({ erreur: "Endpoint manquant." }, 400);

  const db = createDb(c.env.DB);
  await supprimerAbonnementPush(db, { utilisateurId: utilisateur.id }, body.endpoint);
  return c.json({ ok: true });
});

export default push;
