import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import { exporterCSV, exporterExcel, type ColonneExport } from "../lib/exporter";
import type { Utilisateur } from "../hooks/useSession";

interface ParametresRelance {
  modeleRelanceNiveau1: string | null;
  modeleRelanceNiveau2: string | null;
  modeleRelanceNiveau3: string | null;
  modeleRelanceNiveau4: string | null;
  envoiAutomatique: boolean;
}

interface CompteSimulation {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  niveau: number;
  canalPrefere: string | null;
}

interface LigneJournal {
  id: number;
  date: string;
  compteNumero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  niveau: number;
  canal: string;
  resultat: string;
  commentaire: string | null;
}

const LIBELLES_NIVEAU = [1, 2, 3, 4] as const;

const COLONNES_EXPORT: ColonneExport[] = [
  { cle: "date", titre: "Date", type: "date" },
  { cle: "compteNumero", titre: "N° compte" },
  { cle: "nomPayeur", titre: "Nom" },
  { cle: "prenomsPayeur", titre: "Prénoms" },
  { cle: "niveau", titre: "Niveau", type: "nombre" },
  { cle: "canal", titre: "Canal" },
  { cle: "resultat", titre: "Résultat" },
  { cle: "commentaire", titre: "Commentaire" },
];

export function ModelesRelance({ utilisateur }: { utilisateur: Utilisateur }) {
  const navigate = useNavigate();
  const estAdministrateur = utilisateur.role === "Administrateur";
  const peutExporter = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";

  const [param, setParam] = useState<ParametresRelance | null>(null);
  const [brouillon, setBrouillon] = useState<ParametresRelance | null>(null);
  const [simulation, setSimulation] = useState<CompteSimulation[] | null>(null);
  const [journal, setJournal] = useState<LigneJournal[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enregistre, setEnregistre] = useState(false);

  useEffect(() => {
    if (estAdministrateur) {
      api<ParametresRelance>("/parametres")
        .then((d) => {
          setParam(d);
          setBrouillon(d);
        })
        .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
    }
    api<{ resultats: CompteSimulation[] }>("/relances/a-faire")
      .then((d) => setSimulation(d.resultats))
      .catch(() => {});
    api<{ resultats: LigneJournal[] }>("/relances/journal")
      .then((d) => setJournal(d.resultats))
      .catch(() => {});
  }, [estAdministrateur]);

  async function exporterJournal(format: "csv" | "excel") {
    if (!journal) return;
    const options = {
      nomFichier: `relances.${format === "csv" ? "csv" : "xlsx"}`,
      titre: "Journal des relances",
      colonnes: COLONNES_EXPORT,
      lignes: journal as unknown as Record<string, unknown>[],
      typeAudit: "relances_journal",
    };
    if (format === "csv") await exporterCSV(options);
    else await exporterExcel(options);
  }

  async function enregistrerModeles() {
    if (!brouillon) return;
    try {
      await api("/parametres", { method: "PUT", body: JSON.stringify(brouillon) });
      setParam(brouillon);
      setEnregistre(true);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur d'enregistrement.");
    }
  }

  return (
    <div className="max-w-3xl flex flex-col gap-5">
      <button
        onClick={() => navigate("/relances")}
        className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]"
      >
        ← Relances à faire
      </button>
      <h1 className="text-2xl font-extrabold m-0">Modèles et automatisation</h1>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}

      {estAdministrateur && brouillon && (
        <>
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3.5">
            <h2 className="text-base font-extrabold m-0">Modèles par niveau</h2>
            <p className="text-xs text-[var(--color-text-muted)] m-0">
              Balises : {"{PRENOM} {NOM} {ASSO} {DETAIL} {TOTAL} {DERNIER} {PAIEMENT} {LIEN_ESPACE}"}
            </p>
            {LIBELLES_NIVEAU.map((n) => {
              const cle = `modeleRelanceNiveau${n}` as keyof ParametresRelance;
              return (
                <label key={n} className="flex flex-col gap-1.5 text-sm font-semibold">
                  Niveau {n}
                  <textarea
                    rows={2}
                    value={(brouillon[cle] as string) ?? ""}
                    onChange={(e) => setBrouillon((b) => (b ? { ...b, [cle]: e.target.value } : b))}
                    className="px-3 py-2 rounded-lg border border-[var(--color-border)] text-sm resize-y"
                  />
                </label>
              );
            })}
            {enregistre && <div className="text-sm text-[var(--color-success)] font-semibold">✓ Modèles enregistrés.</div>}
            <div className="flex justify-end">
              <Button onClick={enregistrerModeles}>Enregistrer les modèles</Button>
            </div>
          </div>

          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-2.5">
            <div className="flex justify-between items-center flex-wrap gap-2">
              <div>
                <h2 className="text-base font-extrabold m-0">Envoi automatique</h2>
                <p className="text-xs text-[var(--color-text-muted)] mt-1 m-0">
                  Désactivé par défaut. Aucun envoi réel n'est câblé tant que ce jalon n'a pas été validé explicitement.
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={brouillon.envoiAutomatique}
                  onChange={(e) => setBrouillon((b) => (b ? { ...b, envoiAutomatique: e.target.checked } : b))}
                  className="w-4 h-4"
                />
                Activer
              </label>
            </div>
          </div>
        </>
      )}

      <div className="bg-[var(--color-warning-bg)] border border-[var(--color-warning)] rounded-2xl p-5">
        <div className="text-sm font-extrabold text-[var(--color-warning)] mb-2">⚠ Simulation — rien n'est jamais envoyé automatiquement</div>
        <p className="text-xs text-[var(--color-text-muted)] mb-3">
          Ce que l'envoi automatique traiterait aujourd'hui s'il était activé. Les relances restent manuelles dans ce jalon.
        </p>
        {!simulation && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}
        {simulation && (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-1.5 pr-3">Compte</th>
                <th className="py-1.5 pr-3">Niveau</th>
                <th className="py-1.5">Canal</th>
              </tr>
            </thead>
            <tbody>
              {simulation.map((s) => (
                <tr key={s.numero}>
                  <td className="py-1.5 pr-3 border-t border-[var(--color-warning)]/30">
                    {s.nomPayeur} {s.prenomsPayeur}
                  </td>
                  <td className="py-1.5 pr-3 border-t border-[var(--color-warning)]/30">{s.niveau}</td>
                  <td className="py-1.5 border-t border-[var(--color-warning)]/30">{s.canalPrefere ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {simulation && simulation.length === 0 && <div className="text-sm text-[var(--color-text-muted)]">Rien à envoyer actuellement.</div>}
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
        <div className="flex justify-between items-center gap-2 flex-wrap mb-3">
          <h2 className="text-base font-extrabold m-0">Journal des relances</h2>
          {peutExporter && journal && journal.length > 0 && (
            <div className="flex gap-2">
              <Button variante="secondaire" onClick={() => exporterJournal("csv")}>
                ⬇ CSV
              </Button>
              <Button variante="secondaire" onClick={() => exporterJournal("excel")}>
                ⬇ Excel
              </Button>
            </div>
          )}
        </div>
        {!journal && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}
        {journal && journal.length === 0 && <div className="text-sm text-[var(--color-text-muted)]">Aucune relance consignée.</div>}
        {journal && journal.length > 0 && (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Date</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Compte</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Niveau</th>
                <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Canal</th>
                <th className="py-1.5 border-b border-[var(--color-border)]">Résultat</th>
              </tr>
            </thead>
            <tbody>
              {journal.map((l) => (
                <tr key={l.id}>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{new Date(l.date).toLocaleDateString("fr-FR")}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">
                    N° {l.compteNumero} {l.nomPayeur} {l.prenomsPayeur}
                  </td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{l.niveau}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{l.canal}</td>
                  <td className="py-1.5 border-b border-[var(--color-border)]">
                    <Badge statut={l.resultat === "envoye" ? "succes" : l.resultat === "echec" ? "danger" : "neutre"}>{l.resultat}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
