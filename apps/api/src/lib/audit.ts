import type { D1Database } from "@cloudflare/workers-types";
import { createDb, journalAudit } from "@asofaso/db";

export async function consignerAudit(
  d1: D1Database,
  params: { utilisateurId: number | null; action: string; cible?: string; details?: unknown }
): Promise<void> {
  const db = createDb(d1);
  await db.insert(journalAudit).values({
    utilisateurId: params.utilisateurId,
    action: params.action,
    cible: params.cible ?? null,
    details: params.details !== undefined ? JSON.stringify(params.details) : null,
    date: new Date().toISOString(),
  });
}
