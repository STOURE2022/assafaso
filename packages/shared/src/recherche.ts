/**
 * Recherche texte libre (nom, prénom, n° de compte...) : insensible à la
 * casse et aux accents, insensible à l'ordre des mots (« mohamed coulibaly »
 * trouve « MOHAMED Coulibaly »). Chaque champ passé est concaténé avant
 * comparaison — ne jamais tester nom et prénom séparément contre le terme
 * complet, ça échoue dès que l'utilisateur tape les deux.
 */
export function correspondRecherche(recherche: string, ...champs: (string | number | null | undefined)[]): boolean {
  const termes = recherche
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (termes.length === 0) return true;

  const cible = champs
    .filter((c): c is string | number => c !== null && c !== undefined)
    .join(" ")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

  return termes.every((t) => cible.includes(t));
}
