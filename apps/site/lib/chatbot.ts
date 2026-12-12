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

/**
 * Score une entrée de FAQ par présence de mots entiers (pas de sous-chaîne) :
 * un mot-clé compte seulement si CHACUN de ses mots apparaît comme mot entier
 * dans le message, dans n'importe quel ordre. Évite deux pièges d'un simple
 * `includes()` : "contact" qui matchait à l'intérieur de "contacter", et une
 * question qui rate le mot-clé juste parce que l'ordre des mots diffère
 * ("comment je peux adhérer" vs le mot-clé "comment adhérer").
 */
function scoreEntree(motsMessage: Set<string>, entree: EntreeFaq): number {
  let score = 0;
  for (const motCle of entree.motsCles) {
    const motsDuMotCle = motCle.split(" ");
    if (motsDuMotCle.every((mot) => motsMessage.has(mot))) {
      score += motsDuMotCle.length;
    }
  }
  return score;
}

export function trouverMeilleureReponse(message: string, faq: EntreeFaq[]): EntreeFaq | null {
  const messageNormalise = normaliser(message);
  if (!messageNormalise) return null;
  const motsMessage = new Set(messageNormalise.split(" "));

  let meilleure: EntreeFaq | null = null;
  let meilleurScore = 0;
  for (const entree of faq) {
    const score = scoreEntree(motsMessage, entree);
    if (score > meilleurScore) {
      meilleurScore = score;
      meilleure = entree;
    }
  }
  return meilleure;
}
