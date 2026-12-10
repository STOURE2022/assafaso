/**
 * Échelle de gravité des 4 niveaux de relance (section 5.2) : une teinte par
 * niveau (du moins urgent au plus urgent), plutôt que deux couleurs partagées
 * par paires. Dérivée des mêmes jetons CSS (--color-warning/--color-danger)
 * que le reste de l'app, donc cohérente en thème clair comme sombre.
 */
export const COULEUR_NIVEAU: Record<1 | 2 | 3 | 4, string> = {
  1: "var(--color-warning)",
  2: "color-mix(in oklab, var(--color-warning) 50%, var(--color-danger) 50%)",
  3: "color-mix(in oklab, var(--color-danger) 75%, var(--color-warning) 25%)",
  4: "var(--color-danger)",
};

export function styleBadgeNiveau(niveau: 1 | 2 | 3 | 4): { color: string; backgroundColor: string } {
  const couleur = COULEUR_NIVEAU[niveau];
  return { color: couleur, backgroundColor: `color-mix(in oklab, ${couleur} 16%, var(--color-surface))` };
}
