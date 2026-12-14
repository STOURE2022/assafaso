import type { Ai, D1Database, R2Bucket } from "@cloudflare/workers-types";
import type { Role } from "@asofaso/shared";

export interface Env {
  DB: D1Database;
  RECUS: R2Bucket;
  DOCUMENTS: R2Bucket;
  MEDIAS_SITE: R2Bucket;
  ASSETS: Fetcher;
  AI: Ai;
  AUTH_CODE_DESACTIVE?: string;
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
