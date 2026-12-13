import type { ReseauxSociaux as ReseauxSociauxType } from "../services/api";

const RESEAUX = [
  { champ: "facebookUrl", icone: "/reseaux/facebook.png", libelle: "Facebook" },
  { champ: "twitterUrl", icone: "/reseaux/x.png", libelle: "X (Twitter)" },
  { champ: "instagramUrl", icone: "/reseaux/instagram.png", libelle: "Instagram" },
  { champ: "tiktokUrl", icone: "/reseaux/tiktok.png", libelle: "TikTok" },
  { champ: "youtubeUrl", icone: "/reseaux/youtube.png", libelle: "YouTube" },
] as const satisfies ReadonlyArray<{ champ: keyof ReseauxSociauxType; icone: string; libelle: string }>;

/** N'affiche que les réseaux dont l'URL est renseignée côté admin ; rien si aucun. */
export function ReseauxSociaux({ reseaux }: { reseaux: ReseauxSociauxType }) {
  const actifs = RESEAUX.filter((r) => reseaux[r.champ]);
  if (actifs.length === 0) return null;

  return (
    <div className="flex items-center gap-3" aria-label="Réseaux sociaux ASOFASO">
      {actifs.map((r) => (
        <a
          key={r.champ}
          href={reseaux[r.champ]!}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={r.libelle}
          title={r.libelle}
          className="w-9 h-9 rounded-full overflow-hidden shadow-subtle hover:scale-110 transition-transform shrink-0"
        >
          <img src={r.icone} alt="" className="w-full h-full object-cover" />
        </a>
      ))}
    </div>
  );
}
