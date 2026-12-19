import { buildPushPayload, type VapidKeys } from "@block65/webcrypto-web-push";
import { and, eq } from "drizzle-orm";
import { createDb, pushSubscriptions } from "@asofaso/db";
import type { Env } from "../types";

type Db = ReturnType<typeof createDb>;

export interface AbonnementPush {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export type CiblePush = { compteNumero: number; utilisateurId?: never } | { utilisateurId: number; compteNumero?: never };

export async function enregistrerAbonnementPush(db: Db, cible: CiblePush, abonnement: AbonnementPush): Promise<void> {
  const existant = (
    await db.select({ id: pushSubscriptions.id }).from(pushSubscriptions).where(eq(pushSubscriptions.endpoint, abonnement.endpoint)).limit(1)
  )[0];

  const valeurs = {
    compteNumero: cible.compteNumero ?? null,
    utilisateurId: cible.utilisateurId ?? null,
    endpoint: abonnement.endpoint,
    cleP256dh: abonnement.keys.p256dh,
    cleAuth: abonnement.keys.auth,
    creeLe: new Date().toISOString(),
  };

  if (existant) {
    await db.update(pushSubscriptions).set(valeurs).where(eq(pushSubscriptions.id, existant.id));
  } else {
    await db.insert(pushSubscriptions).values(valeurs);
  }
}

export async function supprimerAbonnementPush(db: Db, cible: CiblePush, endpoint: string): Promise<void> {
  const condition = cible.compteNumero
    ? and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.compteNumero, cible.compteNumero))
    : and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.utilisateurId, cible.utilisateurId!));
  await db.delete(pushSubscriptions).where(condition);
}

/**
 * Objet de la raison d'être du mailto VAPID (RFC 8292 §2) : jamais affiché à
 * l'utilisateur, seulement lu par les services de push (FCM, APNs...) pour
 * contacter l'exploitant en cas d'abus. Aucune adresse métier existante dans
 * le projet n'est dédiée à cet usage — domaine propre à l'association.
 */
const VAPID_SUBJECT = "mailto:contact@asofaso.fr";

/**
 * Diffuse une notification push à tous les abonnements d'un adhérent ou d'un
 * membre de l'équipe. N'échoue jamais : appelée en aval d'une notification
 * in-app déjà enregistrée (voir lib/notifications.ts), un souci réseau ou de
 * clé VAPID absente (dev local) ne doit jamais faire échouer la requête
 * d'origine. Un abonnement révoqué côté navigateur (404/410) est supprimé.
 */
export async function envoyerNotificationsPush(db: Db, env: Env, cible: CiblePush, titre: string, message: string): Promise<void> {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return;
  const vapid: VapidKeys = { subject: VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY };

  const condition = cible.compteNumero
    ? eq(pushSubscriptions.compteNumero, cible.compteNumero)
    : eq(pushSubscriptions.utilisateurId, cible.utilisateurId!);
  const abonnements = await db.select().from(pushSubscriptions).where(condition);
  if (abonnements.length === 0) return;

  await Promise.all(
    abonnements.map(async (a) => {
      try {
        const payload = await buildPushPayload(
          { data: { titre, message }, options: { ttl: 3600 } },
          { endpoint: a.endpoint, expirationTime: null, keys: { p256dh: a.cleP256dh, auth: a.cleAuth } },
          vapid
        );
        const reponse = await fetch(a.endpoint, payload);
        if (reponse.status === 404 || reponse.status === 410) {
          await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, a.id));
        }
      } catch {
        // Service de push indisponible ou abonnement invalide : la notification
        // in-app reste de toute façon déjà enregistrée, rien d'autre à faire.
      }
    })
  );
}
