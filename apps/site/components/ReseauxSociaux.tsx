import type { ReseauxSociaux as ReseauxSociauxType } from "../services/api";

const TAILLE_DEFAUT = "w-16 h-16";

const RESEAUX = [
  { champ: "facebookUrl", icone: "/reseaux/facebook.png", libelle: "Facebook", taille: TAILLE_DEFAUT },
  { champ: "twitterUrl", icone: "/reseaux/x.png", libelle: "X (Twitter)", taille: TAILLE_DEFAUT },
  { champ: "instagramUrl", icone: "/reseaux/instagram.png", libelle: "Instagram", taille: TAILLE_DEFAUT },
  { champ: "tiktokUrl", icone: "/reseaux/tiktok.png", libelle: "TikTok", taille: TAILLE_DEFAUT },
  { champ: "youtubeUrl", icone: "/reseaux/youtube.png", libelle: "YouTube", taille: "w-20 h-20" },
] as const satisfies ReadonlyArray<{ champ: keyof ReseauxSociauxType; icone: string; libelle: string; taille: string }>;

/** N'affiche que les réseaux dont l'URL est renseignée côté admin ; rien si aucun. */
export function ReseauxSociaux({ reseaux }: { reseaux: ReseauxSociauxType }) {
  const actifs = RESEAUX.filter((r) => reseaux[r.champ]);
  if (actifs.length === 0) return null;

  return (
    <div className="flex items-center gap-3" aria-label="Réseaux sociaux ASOFASO">
      {actifs.map((r, idx) => (
        <a
          key={r.champ}
          href={reseaux[r.champ]!}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={r.libelle}
          title={r.libelle}
          style={{ animationDelay: `${idx * 0.4}s` }}
          className={`${r.taille} icone-reseau-flotte rounded-full overflow-hidden hover:scale-110 transition-transform shrink-0`}
        >
          <img src={r.icone} alt="" className="w-full h-full object-cover" />
        </a>
      ))}
    </div>
  );
}
