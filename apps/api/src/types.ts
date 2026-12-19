import type { Ai, D1Database, R2Bucket } from "@cloudflare/workers-types";
import type { Role } from "@asofaso/shared";

export interface Env {
  DB: D1Database;
  RECUS: R2Bucket;
  DOCUMENTS: R2Bucket;
  MEDIAS_SITE: R2Bucket;
  ASSETS: Fetcher;
  AI: Ai;
  // Notifications push (Web Push, RFC 8291/8292) : clé publique non secrète
  // (var), clé privée en secret Cloudflare (`wrangler secret put`). Absentes
  // en dev local tant qu'elles n'ont pas été ajoutées à .dev.vars — l'envoi
  // push est alors simplement désactivé, jamais bloquant (voir lib/push.ts).
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
}

export interface UtilisateurSession {
  id: number;
  email: string;
  nom: string;
  role: Role;
}

export interface MembreSession {
  compteNumero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  formule: string;
}

export interface Variables {
  utilisateur: UtilisateurSession | null;
  membre: MembreSession | null;
}
