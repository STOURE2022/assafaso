import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import type { Utilisateur } from "../hooks/useSession";

interface LigneAssemblee {
  id: number;
  titre: string;
  date: string;
  lieu: string | null;
  statut: string;
}

function badgeStatut(statut: string): "attention" | "succes" | "neutre" {
  if (statut === "Tenue") return "succes";
  if (statut === "Planifiée") return "attention";
  return "neutre";
}

export function Assemblees({ utilisateur }: { utilisateur: Utilisateur }) {
  const [resultats, setResultats] = useState<LigneAssemblee[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [titre, setTitre] = useState("");
  const [date, setDate] = useState("");
  const [lieu, setLieu] = useState("");

  const peutEcrire = utilisateur.role === "Administrateur" || utilisateur.role === "Secretaire";

  function charger() {
    api<{ resultats: LigneAssemblee[] }>("/assemblees")
      .then((d) => setResultats(d.resultats))
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(charger, []);

  async function creer() {
    if (!titre.trim() || !date) return;
    try {
      await api("/assemblees", { method: "POST", body: JSON.stringify({ titre, date, lieu: lieu || undefined }) });
      setFormulaireOuvert(false);
      setTitre("");
      setDate("");
      setLieu("");
      charger();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    }
  }

  const maintenant = new Date().toISOString();
  const aVenir = (resultats ?? []).filter((a) => a.date >= maintenant && a.statut === "Planifiée");
  const passees = (resultats ?? []).filter((a) => !(a.date >= maintenant && a.statut === "Planifiée"));

  return (
    <div className="max-w-4xl flex flex-col gap-5">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold m-0">Assemblées</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1.5 max-w-lg">
            Assemblées générales de l'association : ordre du jour, présences et compte-rendu.
          </p>
        </div>
        {peutEcrire && <Button onClick={() => setFormulaireOuvert((v) => !v)}>+ Nouvelle assemblée</Button>}
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      {formulaireOuvert && (
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3.5">
          <h2 className="text-base font-extrabold m-0">Nouvelle assemblée</h2>
          <div className="flex gap-3 flex-wrap">
            <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[220px]">
              Titre
              <input value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Assemblée générale ordinaire 2027"
                className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Date et heure
              <input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold flex-1 min-w-[180px]">
              Lieu
              <input value={lieu} onChange={(e) => setLieu(e.target.value)} placeholder="Salle des fêtes, Montreuil"
                className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm" />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <Button variante="secondaire" onClick={() => setFormulaireOuvert(false)}>Annuler</Button>
            <Button onClick={creer} disabled={!titre.trim() || !date}>Créer</Button>
          </div>
        </div>
      )}

      <div>
        <h2 className="text-[13px] font-extrabold uppercase tracking-wide text-[var(--color-text-muted)] mb-3">À venir</h2>
        <div className="flex flex-col gap-2.5">
          {aVenir.map((a) => (
            <Link key={a.id} to={`/assemblees/${a.id}`} className="no-underline text-[var(--color-text)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl px-5.5 py-4.5 flex justify-between items-center gap-4 flex-wrap">
              <div>
                <div className="font-extrabold text-[15px]">{a.titre}</div>
                <div className="text-[13px] text-[var(--color-text-muted)] mt-1">
                  {new Date(a.date).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}
                  {a.lieu ? ` · ${a.lieu}` : ""}
                </div>
              </div>
              <Badge statut={badgeStatut(a.statut)}>{a.statut}</Badge>
            </Link>
          ))}
          {resultats && aVenir.length === 0 && <div className="text-sm text-[var(--color-text-muted)]">Aucune assemblée à venir.</div>}
        </div>
      </div>

      <div>
        <h2 className="text-[13px] font-extrabold uppercase tracking-wide text-[var(--color-text-muted)] mb-3">Passées</h2>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-hidden">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-2 px-4 border-b border-[var(--color-border)]">Assemblée</th>
                <th className="py-2 px-4 border-b border-[var(--color-border)]">Date</th>
                <th className="py-2 px-4 border-b border-[var(--color-border)]">Lieu</th>
                <th className="py-2 px-4 border-b border-[var(--color-border)]">Statut</th>
                <th className="py-2 px-4 border-b border-[var(--color-border)]"></th>
              </tr>
            </thead>
            <tbody>
              {passees.map((a) => (
                <tr key={a.id}>
                  <td className="py-2.5 px-4 border-b border-[var(--color-border)] font-semibold">{a.titre}</td>
                  <td className="py-2.5 px-4 border-b border-[var(--color-border)]">{new Date(a.date).toLocaleDateString("fr-FR")}</td>
                  <td className="py-2.5 px-4 border-b border-[var(--color-border)] text-[var(--color-text-muted)]">{a.lieu ?? "—"}</td>
                  <td className="py-2.5 px-4 border-b border-[var(--color-border)]">
                    <Badge statut={badgeStatut(a.statut)}>{a.statut}</Badge>
                  </td>
                  <td className="py-2.5 px-4 border-b border-[var(--color-border)] text-right">
                    <Link to={`/assemblees/${a.id}`} className="text-xs font-bold text-[var(--color-primary)] no-underline">Ouvrir →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {resultats && passees.length === 0 && <div className="p-6 text-center text-sm text-[var(--color-text-muted)]">Aucune assemblée passée.</div>}
          {!resultats && !erreur && <div className="p-6 text-center text-sm text-[var(--color-text-muted)]">Chargement…</div>}
        </div>
      </div>
    </div>
  );
}
