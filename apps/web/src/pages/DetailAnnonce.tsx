import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { api, ApiError } from "../lib/api";

interface Annonce {
  id: number;
  titre: string;
  message: string;
  canalEmail: boolean;
  canalApp: boolean;
  filtreResume: string | null;
  nbDestinataires: number;
  nbExclus: number;
  pieceJointeNomFichier: string | null;
  pieceJointeTailleOctets: number | null;
  creeLe: string;
  creeParNom: string | null;
}

function formaterTaille(octets: number): string {
  return octets < 1024 * 1024 ? `${Math.round(octets / 1024)} Ko` : `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
}

interface Destinataire {
  id: number;
  compteNumero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  canal: "Email" | "DansApp";
  statut: "Envoye" | "Echec";
  lu: boolean;
}

export function DetailAnnonce() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [annonce, setAnnonce] = useState<Annonce | null>(null);
  const [destinataires, setDestinataires] = useState<Destinataire[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    api<{ annonce: Annonce; destinataires: Destinataire[] }>(`/annonces/${id}`)
      .then((d) => {
        setAnnonce(d.annonce);
        setDestinataires(d.destinataires);
      })
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }, [id]);

  if (erreur) return <div className="text-sm text-[var(--color-danger)]">{erreur}</div>;
  if (!annonce || !destinataires) return <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>;

  return (
    <div className="max-w-3xl flex flex-col gap-5">
      <button onClick={() => navigate("/messages-groupes")} className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]">
        ← Messages groupés
      </button>

      <div>
        <h1 className="text-xl font-extrabold m-0">{annonce.titre}</h1>
        <div className="text-[13px] text-[var(--color-text-muted)] mt-1">
          {new Date(annonce.creeLe).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}
          {annonce.creeParNom ? ` · par ${annonce.creeParNom}` : ""} · {annonce.filtreResume}
        </div>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
        <div className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wide mb-2">Message</div>
        <p className="m-0 text-sm whitespace-pre-line">{annonce.message}</p>
        {annonce.pieceJointeNomFichier && (
          <a
            href={`/api/annonces/${annonce.id}/piece-jointe`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 mt-3 text-sm font-bold text-[var(--color-primary)] no-underline bg-[var(--color-surface-2)] rounded-lg px-3 py-2 w-fit"
          >
            📎 {annonce.pieceJointeNomFichier}
            {annonce.pieceJointeTailleOctets != null && (
              <span className="text-[var(--color-text-muted)] font-normal">({formaterTaille(annonce.pieceJointeTailleOctets)})</span>
            )}
          </a>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4">
          <div className="text-xs font-semibold text-[var(--color-text-muted)]">Destinataires</div>
          <div className="text-xl font-extrabold mt-1">{annonce.nbDestinataires}</div>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4">
          <div className="text-xs font-semibold text-[var(--color-text-muted)]">Exclus de l'e-mail</div>
          <div className="text-xl font-extrabold mt-1">{annonce.nbExclus}</div>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4">
          <div className="text-xs font-semibold text-[var(--color-text-muted)]">Canaux</div>
          <div className="flex gap-1.5 mt-1.5">
            {annonce.canalEmail && <Badge statut="neutre">E-mail</Badge>}
            {annonce.canalApp && <Badge statut="neutre">Dans l'app</Badge>}
          </div>
        </div>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-[var(--color-border)]">
          <h2 className="text-base font-extrabold m-0">Journal par destinataire</h2>
        </div>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-2 px-3 border-b border-[var(--color-border)]">N° compte</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Titulaire</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Canal</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Statut</th>
            </tr>
          </thead>
          <tbody>
            {destinataires.map((d) => (
              <tr key={d.id}>
                <td className="py-2 px-3 border-b border-[var(--color-border)] font-mono text-[var(--color-text-muted)]">{d.compteNumero}</td>
                <td className="py-2 px-3 border-b border-[var(--color-border)] font-semibold">
                  {d.nomPayeur} {d.prenomsPayeur}
                </td>
                <td className="py-2 px-3 border-b border-[var(--color-border)]">{d.canal === "Email" ? "E-mail" : "Dans l'app"}</td>
                <td className="py-2 px-3 border-b border-[var(--color-border)]">
                  {d.canal === "DansApp" ? (
                    <Badge statut={d.lu ? "succes" : "attention"}>{d.lu ? "Lu" : "Non lu"}</Badge>
                  ) : (
                    <Badge statut={d.statut === "Envoye" ? "succes" : "danger"}>{d.statut === "Envoye" ? "Envoyé" : "Échec"}</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {destinataires.length === 0 && <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Aucun destinataire.</div>}
      </div>
    </div>
  );
}
