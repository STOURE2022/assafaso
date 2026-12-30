import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import type { Utilisateur } from "../hooks/useSession";

interface Releve {
  id: number;
  nomFichier: string;
  nbLignes: number;
  nbDoublons: number;
  nbRapprocheesAuto: number;
  creeLe: string;
  importeParNom: string | null;
}

interface Ligne {
  id: number;
  date: string;
  libelle: string;
  montant: number;
  statut: "NonRapprochee" | "Rapprochee" | "HorsPerimetre" | "Ignoree";
  scoreSuggestion: number;
  compteSuggereNumero: number | null;
  compteSuggereNom: string | null;
  compteSuggerePrenoms: string | null;
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

const LIBELLES_STATUT: Record<Ligne["statut"], { texte: string; statut: "succes" | "attention" | "neutre" | "danger" }> = {
  NonRapprochee: { texte: "À traiter", statut: "attention" },
  Rapprochee: { texte: "Rapprochée", statut: "succes" },
  HorsPerimetre: { texte: "Hors périmètre", statut: "neutre" },
  Ignoree: { texte: "Ignorée", statut: "neutre" },
};

export function DetailReleve({ utilisateur }: { utilisateur: Utilisateur }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const peutEcrire = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";
  const [releve, setReleve] = useState<Releve | null>(null);
  const [lignes, setLignes] = useState<Ligne[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<number | null>(null);

  function charger() {
    api<{ releve: Releve; lignes: Ligne[] }>(`/releves/${id}`)
      .then((d) => {
        setReleve(d.releve);
        setLignes(d.lignes);
      })
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(charger, [id]);

  async function reactiver(ligneId: number) {
    setEnCours(ligneId);
    setErreur(null);
    try {
      await api(`/releves/lignes/${ligneId}/reactiver`, { method: "POST" });
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur.");
    } finally {
      setEnCours(null);
    }
  }

  if (erreur && !releve) return <div className="text-sm text-[var(--color-danger)]">{erreur}</div>;
  if (!releve || !lignes) return <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>;

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <button onClick={() => navigate("/releves-bancaires")} className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]">
        ← Relevés bancaires
      </button>

      <div>
        <h1 className="text-xl font-extrabold m-0">{releve.nomFichier}</h1>
        <div className="text-[13px] text-[var(--color-text-muted)] mt-1">
          {new Date(releve.creeLe).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}
          {releve.importeParNom ? ` · par ${releve.importeParNom}` : ""} · {releve.nbLignes} ligne(s), {releve.nbDoublons} doublon(s) ignoré(s)
        </div>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Date</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Libellé</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Montant</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Suggestion</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]">Statut</th>
              <th className="py-2 px-3 border-b border-[var(--color-border)]"></th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.id}>
                <td className="py-2 px-3 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">{new Date(l.date).toLocaleDateString("fr-FR")}</td>
                <td className="py-2 px-3 border-b border-[var(--color-border)] max-w-[280px] truncate">{l.libelle}</td>
                <td className={`py-2 px-3 border-b border-[var(--color-border)] font-bold ${l.montant < 0 ? "text-[var(--color-text-muted)]" : ""}`}>{euros(l.montant)}</td>
                <td className="py-2 px-3 border-b border-[var(--color-border)]">
                  {l.compteSuggereNumero ? `N° ${l.compteSuggereNumero} — ${l.compteSuggereNom} ${l.compteSuggerePrenoms} (${l.scoreSuggestion}/100)` : "—"}
                </td>
                <td className="py-2 px-3 border-b border-[var(--color-border)]">
                  <Badge statut={LIBELLES_STATUT[l.statut].statut}>{LIBELLES_STATUT[l.statut].texte}</Badge>
                </td>
                <td className="py-2 px-3 border-b border-[var(--color-border)] text-right">
                  {peutEcrire && l.statut === "Ignoree" && (
                    <Button variante="secondaire" onClick={() => reactiver(l.id)} disabled={enCours === l.id}>
                      {enCours === l.id ? "…" : "Réactiver"}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {lignes.length === 0 && <div className="text-sm text-[var(--color-text-muted)] text-center py-6">Aucune ligne.</div>}
      </div>
    </div>
  );
}
