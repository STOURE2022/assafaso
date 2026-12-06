import { createDb, parametresAssociation } from "@asofaso/db";
import { eq } from "drizzle-orm";
import type { D1Database } from "@cloudflare/workers-types";
import type { ParametresTarifs } from "@asofaso/core";

export async function chargerParametresTarifs(d1: D1Database): Promise<{ params: ParametresTarifs; jourLimite: number }> {
  const db = createDb(d1);
  const ligne = (await db.select().from(parametresAssociation).where(eq(parametresAssociation.id, 1)).limit(1))[0];
  if (!ligne) {
    return {
      params: { tarifFamille: 1000, tarifIndividuel: 1000, debutSuivi: "2024-01-01", seuils: { niveau1: 1, niveau2: 2, niveau3: 4, niveau4: 6 } },
      jourLimite: 10,
    };
  }
  return {
    params: {
      tarifFamille: ligne.tarifFamille,
      tarifIndividuel: ligne.tarifIndividuel,
      debutSuivi: ligne.debutSuivi,
      seuils: {
        niveau1: ligne.seuilNiveau1,
        niveau2: ligne.seuilNiveau2,
        niveau3: ligne.seuilNiveau3,
        niveau4: ligne.seuilNiveau4,
      },
    },
    jourLimite: ligne.jourLimite,
  };
}
