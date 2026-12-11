import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { api, ApiError } from "../lib/api";

interface Rapport {
  comptes: { total: number; personnes: number; paiements: number };
  indicateurs: {
    moisRef: string;
    comptesActifs: number;
    aJour: number;
    enRetard: number;
    parNiveau: Record<"1" | "2" | "3" | "4", number>;
    resteRecouvrable: number;
    plusGrosRetards: Array<{ numero: number; moisRetard: number; montant: number }>;
    comptesClosAvecSolde: Array<{ numero: number; solde: number }>;
    tropPercus: Array<{ numero: number; montant: number }>;
  };
  encaissements2026: { cotisation: number; adhesion: number };
  personnes: { actives: number; decedees: number };
  reference: {
    comptesActifs: number;
    aJour: number;
    enRetard: number;
    niveau1: number;
    niveau2: number;
    niveau3: number;
    niveau4: number;
    resteRecouvrable: number;
    encaissementsCotisation2026: number;
    encaissementsAdhesion2026: number;
    personnesDecedees: number;
    plusGrosRetards: Array<{ numero: number; moisRetard: number; montant: number }>;
    comptesClosAvecSolde: Array<{ numero: number; solde: number }>;
    tropPercus: Array<{ numero: number; montant: number }>;
  };
  anomalies: Array<{ id: number; cible: string | null; date: string; type: string | null; message: string | null }>;
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function LigneComparaison({ label, obtenu, attendu }: { label: string; obtenu: number; attendu: number }) {
  const ok = obtenu === attendu;
  return (
    <tr>
      <td className="py-2 pr-4 text-sm">{label}</td>
      <td className="py-2 pr-4 text-sm font-bold text-right">{obtenu}</td>
      <td className="py-2 pr-4 text-sm text-right text-[var(--color-text-muted)]">{attendu}</td>
      <td className="py-2 text-sm">
        <Badge statut={ok ? "succes" : "attention"}>{ok ? "✓ conforme" : `écart ${obtenu - attendu > 0 ? "+" : ""}${obtenu - attendu}`}</Badge>
      </td>
    </tr>
  );
}

const LIBELLES_TYPE_ANOMALIE: Record<string, string> = {
  absent_listing: "Absent du listing",
  absent_cotisation_recente: "Absent des cotisations 2024-2027",
  date_entree_divergente: "Date d'entrée divergente",
  date_entree_anterieure_au_compte: "Date d'entrée antérieure au compte (scission probable)",
  frais_adhesion_partiel: "Frais d'adhésion partiel",
  frais_adhesion_non_reconnu: "Frais d'adhésion non reconnu",
  debut_cotisation_deduit: "Début de cotisation déduit",
  annotation_non_reconnue: "Annotation non reconnue",
  personnes_manquantes: "Personnes manquantes",
  fermeture_sans_paiement_prealable: "Fermeture sans paiement préalable",
  titulaire_decede_famille: "Titulaire décédé (famille)",
  deces_et_fermeture_grille: "Décès et fermeture simultanés",
  exclusion_signalee_grille: "Exclusion signalée (grille)",
};

export function RapportImport() {
  const navigate = useNavigate();
  const [rapport, setRapport] = useState<Rapport | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [filtreType, setFiltreType] = useState<string>("tous");

  useEffect(() => {
    api<Rapport>("/import/rapport")
      .then(setRapport)
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }, []);

  if (erreur) return <div className="text-sm text-[var(--color-danger)]">{erreur}</div>;
  if (!rapport) return <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>;

  const types = Array.from(new Set(rapport.anomalies.map((a) => a.type ?? "autre")));
  const anomaliesAffichees = rapport.anomalies.filter((a) => filtreType === "tous" || (a.type ?? "autre") === filtreType);

  return (
    <div className="max-w-4xl flex flex-col gap-6">
      <button onClick={() => navigate("/comptes")} className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]">
        ← Retour aux comptes
      </button>

      <div>
        <h1 className="text-2xl font-extrabold m-0">Rapport d'import</h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1">
          Import depuis COTISATION ASOFASO.xlsx et LISTING ADHERENTS ASOFASO.xlsx — comparaison aux résultats de référence (section 8), au {" "}
          {rapport.indicateurs.moisRef.slice(0, 7)} (mois de référence).
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <div className="text-xs font-semibold text-[var(--color-text-muted)]">Comptes</div>
          <div className="text-2xl font-extrabold mt-1">{rapport.comptes.total}</div>
        </Card>
        <Card>
          <div className="text-xs font-semibold text-[var(--color-text-muted)]">Personnes</div>
          <div className="text-2xl font-extrabold mt-1">{rapport.comptes.personnes}</div>
        </Card>
        <Card>
          <div className="text-xs font-semibold text-[var(--color-text-muted)]">Paiements</div>
          <div className="text-2xl font-extrabold mt-1">{rapport.comptes.paiements}</div>
        </Card>
      </div>

      <Card>
        <h2 className="text-base font-extrabold m-0 mb-4">Comparaison aux résultats de référence</h2>
        <table className="w-full">
          <thead>
            <tr className="text-left text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-1 pr-4">Indicateur</th>
              <th className="py-1 pr-4 text-right">Obtenu</th>
              <th className="py-1 pr-4 text-right">Attendu</th>
              <th className="py-1">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            <LigneComparaison label="Comptes actifs" obtenu={rapport.indicateurs.comptesActifs} attendu={rapport.reference.comptesActifs} />
            <LigneComparaison label="À jour" obtenu={rapport.indicateurs.aJour} attendu={rapport.reference.aJour} />
            <LigneComparaison label="En retard" obtenu={rapport.indicateurs.enRetard} attendu={rapport.reference.enRetard} />
            <LigneComparaison label="Retard niveau 1" obtenu={rapport.indicateurs.parNiveau["1"]} attendu={rapport.reference.niveau1} />
            <LigneComparaison label="Retard niveau 2" obtenu={rapport.indicateurs.parNiveau["2"]} attendu={rapport.reference.niveau2} />
            <LigneComparaison label="Retard niveau 3" obtenu={rapport.indicateurs.parNiveau["3"]} attendu={rapport.reference.niveau3} />
            <LigneComparaison label="Retard niveau 4" obtenu={rapport.indicateurs.parNiveau["4"]} attendu={rapport.reference.niveau4} />
            <LigneComparaison
              label="Personnes décédées"
              obtenu={rapport.personnes.decedees}
              attendu={rapport.reference.personnesDecedees}
            />
          </tbody>
        </table>

        <div className="mt-4 pt-4 border-t border-[var(--color-border)] grid grid-cols-2 gap-4 text-sm">
          <div>
            <div className="text-[var(--color-text-muted)]">Reste à recouvrer (comptes actifs)</div>
            <div className="font-bold">
              {euros(rapport.indicateurs.resteRecouvrable)}{" "}
              <span className="text-[var(--color-text-muted)] font-normal">(attendu {euros(rapport.reference.resteRecouvrable)})</span>
            </div>
          </div>
          <div>
            <div className="text-[var(--color-text-muted)]">Encaissements 2026</div>
            <div className="font-bold">
              {euros(rapport.encaissements2026.cotisation)} cotisations + {euros(rapport.encaissements2026.adhesion)} adhésions
            </div>
            <div className="text-[var(--color-text-muted)]">
              attendu {euros(rapport.reference.encaissementsCotisation2026)} + {euros(rapport.reference.encaissementsAdhesion2026)}
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="text-base font-extrabold m-0 mb-3">Plus gros retards</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-1 pr-4">N° compte</th>
              <th className="py-1 pr-4 text-right">Mois de retard</th>
              <th className="py-1 text-right">Montant</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {rapport.indicateurs.plusGrosRetards.slice(0, 5).map((r) => (
              <tr key={r.numero}>
                <td className="py-1.5 pr-4 font-mono">{r.numero}</td>
                <td className="py-1.5 pr-4 text-right">{r.moisRetard}</td>
                <td className="py-1.5 text-right font-semibold">{euros(r.montant)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-xs text-[var(--color-text-muted)] mt-3">
          Référence : N° {rapport.reference.plusGrosRetards.map((r) => `${r.numero} (${r.moisRetard} mois, ${euros(r.montant)})`).join(", ")}.
        </p>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <h2 className="text-base font-extrabold m-0 mb-3">Comptes clos avec solde</h2>
          {rapport.indicateurs.comptesClosAvecSolde.map((c) => (
            <div key={c.numero} className="text-sm flex justify-between py-1">
              <span className="font-mono">N° {c.numero}</span>
              <span className="font-semibold">{euros(c.solde)}</span>
            </div>
          ))}
        </Card>
        <Card>
          <h2 className="text-base font-extrabold m-0 mb-3">Trop-perçus (après décès)</h2>
          {rapport.indicateurs.tropPercus.map((c) => (
            <div key={c.numero} className="text-sm flex justify-between py-1">
              <span className="font-mono">N° {c.numero}</span>
              <span className="font-semibold">{euros(c.montant)}</span>
            </div>
          ))}
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <h2 className="text-base font-extrabold m-0">Anomalies à vérifier ({rapport.anomalies.length})</h2>
          <select
            value={filtreType}
            onChange={(e) => setFiltreType(e.target.value)}
            className="text-sm rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5"
          >
            <option value="tous">Tous les types</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {LIBELLES_TYPE_ANOMALIE[t] ?? t} ({rapport.anomalies.filter((a) => (a.type ?? "autre") === t).length})
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col divide-y divide-[var(--color-border)] max-h-[480px] overflow-y-auto">
          {anomaliesAffichees.map((a) => (
            <div key={a.id} className="py-2.5 text-sm flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-[var(--color-text-muted)]">{a.cible ?? "—"}</span>
                <Badge statut="neutre">{LIBELLES_TYPE_ANOMALIE[a.type ?? ""] ?? a.type ?? "autre"}</Badge>
              </div>
              <div>{a.message}</div>
            </div>
          ))}
          {anomaliesAffichees.length === 0 && <div className="text-sm text-[var(--color-text-muted)] py-4">Aucune anomalie pour ce filtre.</div>}
        </div>
      </Card>
    </div>
  );
}
