export function normaliser(texte: string): string {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface EntreeFaq {
  id: string;
  question: string;
  motsCles: string[];
  reponse: string;
}

/** Score une entrée de FAQ par rapport à un message normalisé : plus un mot-clé est long (en nombre de mots), plus il pèse lourd s'il est trouvé. */
function scoreEntree(messageNormalise: string, entree: EntreeFaq): number {
  let score = 0;
  for (const motCle of entree.motsCles) {
    if (messageNormalise.includes(motCle)) {
      score += motCle.split(" ").length;
    }
  }
  return score;
}

export function trouverMeilleureReponse(message: string, faq: EntreeFaq[]): EntreeFaq | null {
  const messageNormalise = normaliser(message);
  if (!messageNormalise) return null;

  let meilleure: EntreeFaq | null = null;
  let meilleurScore = 0;
  for (const entree of faq) {
    const score = scoreEntree(messageNormalise, entree);
    if (score > meilleurScore) {
      meilleurScore = score;
      meilleure = entree;
    }
  }
  return meilleure;
}
