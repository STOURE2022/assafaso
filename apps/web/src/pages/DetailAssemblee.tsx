import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import { exporterCSV, exporterExcel, type ColonneExport } from "../lib/exporter";
import type { Utilisateur } from "../hooks/useSession";

interface Assemblee {
  id: number;
  titre: string;
  date: string;
  lieu: string | null;
  statut: string;
  compteRendu: string | null;
}

interface PointOrdreJour {
  id: number;
  ordre: number;
  texte: string;
}

interface Presence {
  id: number;
  nom: string;
  compteNumero: number | null;
}

const STATUTS = ["Planifiée", "Tenue", "Annulée"] as const;

const COLONNES_EXPORT: ColonneExport[] = [
  { cle: "nom", titre: "Nom" },
  { cle: "compteNumero", titre: "N° compte" },
];

export function DetailAssemblee({ utilisateur }: { utilisateur: Utilisateur }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [assemblee, setAssemblee] = useState<Assemblee | null>(null);
  const [points, setPoints] = useState<PointOrdreJour[] | null>(null);
  const [presences, setPresences] = useState<Presence[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [nouveauPoint, setNouveauPoint] = useState("");
  const [nouvellePresence, setNouvellePresence] = useState("");
  const [compteRenduBrouillon, setCompteRenduBrouillon] = useState("");
  const [enregistrementCompteRendu, setEnregistrementCompteRendu] = useState(false);

  const peutEcrire = utilisateur.role === "Administrateur" || utilisateur.role === "Secretaire";
  const peutExporter = utilisateur.role === "Administrateur" || utilisateur.role === "Secretaire";

  async function exporter(format: "csv" | "excel") {
    if (!presences || !assemblee) return;
    const options = {
      nomFichier: `presences-${assemblee.titre.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${format === "csv" ? "csv" : "xlsx"}`,
      titre: `Présences — ${assemblee.titre}`,
      colonnes: COLONNES_EXPORT,
      lignes: presences as unknown as Record<string, unknown>[],
      typeAudit: "assemblee_presences",
    };
    if (format === "csv") await exporterCSV(options);
    else await exporterExcel(options);
  }

  function charger() {
    api<{ assemblee: Assemblee; pointsOrdreJour: PointOrdreJour[]; presences: Presence[] }>(`/assemblees/${id}`)
      .then((d) => {
        setAssemblee(d.assemblee);
        setPoints(d.pointsOrdreJour);
        setPresences(d.presences);
        setCompteRenduBrouillon(d.assemblee.compteRendu ?? "");
      })
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }

  useEffect(charger, [id]);

  async function changerStatut(statut: string) {
    try {
      const maj = await api<Assemblee>(`/assemblees/${id}`, { method: "PUT", body: JSON.stringify({ statut }) });
      setAssemblee(maj);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    }
  }

  async function enregistrerCompteRendu() {
    setEnregistrementCompteRendu(true);
    try {
      const maj = await api<Assemblee>(`/assemblees/${id}`, { method: "PUT", body: JSON.stringify({ compteRendu: compteRenduBrouillon }) });
      setAssemblee(maj);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    } finally {
      setEnregistrementCompteRendu(false);
    }
  }

  async function ajouterPoint() {
    if (!nouveauPoint.trim()) return;
    await api(`/assemblees/${id}/ordre-du-jour`, { method: "POST", body: JSON.stringify({ texte: nouveauPoint }) });
    setNouveauPoint("");
    charger();
  }

  async function ajouterPresence() {
    if (!nouvellePresence.trim()) return;
    await api(`/assemblees/${id}/presences`, { method: "POST", body: JSON.stringify({ identifiant: nouvellePresence }) });
    setNouvellePresence("");
    charger();
  }

  if (erreur) return <div className="text-sm text-[var(--color-danger)]">{erreur}</div>;
  if (!assemblee || !points || !presences) return <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>;

  return (
    <div className="max-w-2xl flex flex-col gap-5">
      <button onClick={() => navigate("/assemblees")} className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]">
        ← Assemblées
      </button>

      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-extrabold m-0">{assemblee.titre}</h1>
          <div className="text-[13px] text-[var(--color-text-muted)] mt-1">
            {new Date(assemblee.date).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}
            {assemblee.lieu ? ` · ${assemblee.lieu}` : ""}
          </div>
        </div>
        {peutEcrire ? (
          <select
            value={assemblee.statut}
            onChange={(e) => changerStatut(e.target.value)}
            className="px-3.5 py-2 rounded-lg border border-[var(--color-border)] text-sm font-bold"
          >
            {STATUTS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        ) : (
          <span className="text-sm font-bold">{assemblee.statut}</span>
        )}
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3.5">
        <h2 className="text-base font-extrabold m-0">Ordre du jour</h2>
        <div className="flex flex-col gap-1">
          {points.map((p) => (
            <div key={p.id} className="flex gap-2.5 items-baseline py-1.5">
              <span className="font-extrabold text-[13px] text-[var(--color-text-muted)] flex-none">{p.ordre}.</span>
              <span className="text-sm">{p.texte}</span>
            </div>
          ))}
          {points.length === 0 && <div className="text-sm text-[var(--color-text-muted)]">Aucun point pour l'instant.</div>}
        </div>
        {peutEcrire && (
          <div className="flex gap-2.5 border-t border-[var(--color-border)] pt-3.5">
            <input
              value={nouveauPoint}
              onChange={(e) => setNouveauPoint(e.target.value)}
              placeholder="Ajouter un point à l'ordre du jour…"
              className="flex-1 px-3 py-2.5 rounded-lg border border-[var(--color-border)] text-sm"
            />
            <Button onClick={ajouterPoint}>Ajouter</Button>
          </div>
        )}
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3.5">
        <div className="flex justify-between items-baseline gap-2 flex-wrap">
          <h2 className="text-base font-extrabold m-0">Présences</h2>
          <div className="flex items-center gap-3">
            <span className="text-sm text-[var(--color-text-muted)]">{presences.length} présent(s)</span>
            {peutExporter && presences.length > 0 && (
              <div className="flex gap-2">
                <Button variante="secondaire" onClick={() => exporter("csv")}>
                  ⬇ CSV
                </Button>
                <Button variante="secondaire" onClick={() => exporter("excel")}>
                  ⬇ Excel
                </Button>
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {presences.map((p) => (
            <span key={p.id} className="bg-[var(--color-surface-2)] rounded-full px-3 py-1.5 text-sm font-semibold">
              {p.nom}
            </span>
          ))}
          {presences.length === 0 && <div className="text-sm text-[var(--color-text-muted)]">Aucune présence enregistrée.</div>}
        </div>
        {peutEcrire && (
          <div className="flex gap-2.5 border-t border-[var(--color-border)] pt-3.5">
            <input
              value={nouvellePresence}
              onChange={(e) => setNouvellePresence(e.target.value)}
              placeholder="N° de compte ou nom…"
              className="flex-1 px-3 py-2.5 rounded-lg border border-[var(--color-border)] text-sm"
            />
            <Button onClick={ajouterPresence}>Ajouter</Button>
          </div>
        )}
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3">
        <h2 className="text-base font-extrabold m-0">Compte-rendu</h2>
        {peutEcrire ? (
          <>
            <textarea
              rows={4}
              value={compteRenduBrouillon}
              onChange={(e) => setCompteRenduBrouillon(e.target.value)}
              placeholder="Rédigé une fois l'assemblée tenue…"
              className="px-3 py-2.5 rounded-lg border border-[var(--color-border)] text-sm resize-y"
            />
            <div className="flex justify-end">
              <Button onClick={enregistrerCompteRendu} disabled={enregistrementCompteRendu}>Enregistrer</Button>
            </div>
          </>
        ) : (
          <p className="text-sm m-0 whitespace-pre-line">{assemblee.compteRendu || "Aucun compte-rendu pour l'instant."}</p>
        )}
      </div>
    </div>
  );
}
