import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";
import { api, ApiError } from "../lib/api";
import { exporterExcel, type ColonneExport } from "../lib/exporter";
import type { Preferences } from "../hooks/usePreferences";
import type { Utilisateur } from "../hooks/useSession";

interface ExportComptable {
  cle: string;
  libelle: string;
  chemin: string;
  cheminDonnees?: string;
  colonnes: ColonneExport[];
}

const EXPORTS_COMPTABLE: ExportComptable[] = [
  {
    cle: "journal",
    libelle: "Journal des encaissements",
    chemin: "/exports/comptable/journal-encaissements",
    colonnes: [
      { cle: "compteNumero", titre: "N° compte" },
      { cle: "nomPayeur", titre: "Nom" },
      { cle: "prenomsPayeur", titre: "Prénoms" },
      { cle: "type", titre: "Type" },
      { cle: "moisConcerne", titre: "Mois concerné" },
      { cle: "mode", titre: "Mode" },
      { cle: "montant", titre: "Montant", type: "montant" },
      { cle: "origine", titre: "Origine" },
    ],
  },
  {
    cle: "synthese",
    libelle: "Synthèse par mode",
    chemin: "/exports/comptable/synthese",
    colonnes: [
      { cle: "mois", titre: "Mois" },
      { cle: "type", titre: "Type" },
      { cle: "mode", titre: "Mode" },
      { cle: "nombre", titre: "Nombre", type: "nombre" },
      { cle: "montant", titre: "Montant", type: "montant" },
    ],
  },
  {
    cle: "situation",
    libelle: "Situation des comptes",
    chemin: "/exports/comptable/situation-comptes",
    colonnes: [
      { cle: "numero", titre: "N° compte" },
      { cle: "nomPayeur", titre: "Nom" },
      { cle: "prenomsPayeur", titre: "Prénoms" },
      { cle: "statut", titre: "Statut" },
      { cle: "du", titre: "Dû", type: "montant" },
      { cle: "paye", titre: "Payé", type: "montant" },
      { cle: "resteTotal", titre: "Reste", type: "montant" },
    ],
  },
  {
    cle: "retard",
    libelle: "Créances en retard",
    chemin: "/exports/rapport-retards",
    cheminDonnees: "enRetard",
    colonnes: [
      { cle: "numero", titre: "N° compte" },
      { cle: "nomPayeur", titre: "Nom" },
      { cle: "prenomsPayeur", titre: "Prénoms" },
      { cle: "niveau", titre: "Niveau", type: "nombre" },
      { cle: "moisRetard", titre: "Mois de retard", type: "nombre" },
      { cle: "resteTotal", titre: "Reste", type: "montant" },
    ],
  },
  {
    cle: "caisse",
    libelle: "Situation de la caisse",
    chemin: "/exports/comptable/situation-caisse",
    cheminDonnees: "resultats",
    colonnes: [
      { cle: "compteNumero", titre: "N° compte" },
      { cle: "nomPayeur", titre: "Nom" },
      { cle: "prenomsPayeur", titre: "Prénoms" },
      { cle: "moisConcerne", titre: "Mois concerné" },
      { cle: "montant", titre: "Montant", type: "montant" },
    ],
  },
  {
    cle: "remises",
    libelle: "Remises en banque",
    chemin: "/exports/comptable/remises-banque",
    colonnes: [
      { cle: "date", titre: "Date" },
      { cle: "montant", titre: "Montant déposé", type: "montant" },
      { cle: "totalPaiements", titre: "Total paiements", type: "montant" },
      { cle: "ecartMotif", titre: "Motif de l'écart" },
    ],
  },
  {
    cle: "avances",
    libelle: "Cotisations perçues d'avance",
    chemin: "/exports/rapport-retards",
    cheminDonnees: "avances",
    colonnes: [
      { cle: "numero", titre: "N° compte" },
      { cle: "nomPayeur", titre: "Nom" },
      { cle: "prenomsPayeur", titre: "Prénoms" },
      { cle: "avance", titre: "Avance", type: "montant" },
    ],
  },
  {
    cle: "paiements_annules",
    libelle: "Paiements annulés et avoirs",
    chemin: "/exports/comptable/paiements-annules",
    colonnes: [
      { cle: "compteNumero", titre: "N° compte" },
      { cle: "nomPayeur", titre: "Nom" },
      { cle: "prenomsPayeur", titre: "Prénoms" },
      { cle: "type", titre: "Type" },
      { cle: "moisConcerne", titre: "Mois concerné" },
      { cle: "montant", titre: "Montant", type: "montant" },
      { cle: "mode", titre: "Mode" },
      { cle: "motifAnnulation", titre: "Motif d'annulation" },
      { cle: "avoirNumero", titre: "N° d'avoir" },
    ],
  },
  {
    cle: "cagnottes",
    libelle: "Cagnottes par collecte",
    chemin: "/cagnottes",
    colonnes: [
      { cle: "titre", titre: "Titre" },
      { cle: "statut", titre: "Statut" },
      { cle: "objectif", titre: "Objectif", type: "montant" },
      { cle: "collecte", titre: "Collecte / solde", type: "montant" },
      { cle: "nbContributions", titre: "Nombre de contributions", type: "nombre" },
    ],
  },
];

interface Kpi {
  label: string;
  valeur: string;
  tendance: string;
  bonne: boolean;
}

interface TodoItem {
  icone: string;
  label: string;
  compte: number;
  cle: string;
}

interface DonneesTableauDeBord {
  annee: number;
  derniereMiseAJour: string;
  todo: TodoItem[];
  kpis: Kpi[];
  encaissementsParMois: Array<{ mois: number; cotisation: number; adhesion: number }>;
  retardsParNiveau: Record<"1" | "2" | "3" | "4", number>;
  repartitionPays: Array<{ pays: string; nombre: number }>;
  comptable: {
    encaissementsAnnee: { cotisation: number; adhesion: number };
    ecartsSignales: number;
    comptesClosAvecSolde: Array<{ numero: number; solde: number }>;
    remisesAvecEcart: Array<{ date: string; montant: number; totalPaiements: number; ecartMotif: string }>;
  };
}

const MOIS_LIBELLES = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];
const LIEN_PAR_CLE: Record<string, string> = { retard: "/comptes?niveau=1", especes: "/caisse", ecart: "/caisse" };

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

const MARGE_GAUCHE = 46;
const MARGE_DROITE = 56;
const HAUT = 14;
const BAS = 170;
const LARGEUR_TOTALE = 600;
const LARGEUR_TRACE = LARGEUR_TOTALE - MARGE_GAUCHE - MARGE_DROITE;

function eurosArrondis(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " €";
}

function arrondiLisible(valeur: number): number {
  if (valeur <= 0) return 100;
  const exposant = Math.pow(10, Math.floor(Math.log10(valeur)));
  const fraction = valeur / exposant;
  const fractionLisible = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return fractionLisible * exposant;
}

function GraphiqueEncaissements({ donnees }: { donnees: DonneesTableauDeBord["encaissementsParMois"] }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [surIndex, setSurIndex] = useState<number | null>(null);

  const maxBrut = Math.max(1, ...donnees.map((d) => Math.max(d.cotisation, d.adhesion)));
  const maxAxe = arrondiLisible(maxBrut * 1.15);
  const hauteurTrace = BAS - HAUT;

  const xPour = (i: number) => MARGE_GAUCHE + (donnees.length <= 1 ? 0 : (i / (donnees.length - 1)) * LARGEUR_TRACE);
  const yPour = (valeur: number) => BAS - (valeur / maxAxe) * hauteurTrace;

  const chemin = (cle: "cotisation" | "adhesion") =>
    donnees.map((d, i) => `${i === 0 ? "M" : "L"}${xPour(i).toFixed(1)},${yPour(d[cle]).toFixed(1)}`).join(" ");

  const TICKS = [0, 0.25, 0.5, 0.75, 1];

  function gererSurvol(e: React.MouseEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg || donnees.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * LARGEUR_TOTALE;
    const ratio = (xSvg - MARGE_GAUCHE) / LARGEUR_TRACE;
    const index = Math.round(ratio * (donnees.length - 1));
    setSurIndex(Math.max(0, Math.min(donnees.length - 1, index)));
  }

  const donneeSurvolee = surIndex !== null ? donnees[surIndex] : null;
  const dernier = donnees.at(-1);
  const positionTooltipPct = surIndex !== null ? (xPour(surIndex) / LARGEUR_TOTALE) * 100 : 0;

  return (
    <div>
      <div className="flex justify-between items-center mb-1 flex-wrap gap-2">
        <h2 className="text-base font-extrabold m-0">Encaissements par mois</h2>
        <div className="flex gap-4 text-xs font-bold">
          <span style={{ color: "var(--series-1)" }}>● Cotisations</span>
          <span style={{ color: "var(--series-2)" }}>● Adhésions</span>
        </div>
      </div>
      <div style={{ position: "relative" }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${LARGEUR_TOTALE} 190`}
          className="w-full"
          style={{ height: 200, cursor: "crosshair" }}
          role="img"
          aria-label="Encaissements mensuels, cotisations et adhésions"
          onMouseMove={gererSurvol}
          onMouseLeave={() => setSurIndex(null)}
        >
          {TICKS.map((t) => {
            const y = yPour(t * maxAxe);
            return (
              <g key={t}>
                <line x1={MARGE_GAUCHE} y1={y} x2={LARGEUR_TOTALE - MARGE_DROITE + 6} y2={y} stroke="var(--color-border)" strokeWidth={1} />
                <text x={MARGE_GAUCHE - 8} y={y} textAnchor="end" dominantBaseline="middle" className="fill-[var(--color-text-muted)]" fontSize={10}>
                  {eurosArrondis(t * maxAxe)}
                </text>
              </g>
            );
          })}

          <path d={chemin("cotisation")} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <path d={chemin("adhesion")} fill="none" stroke="var(--series-2)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

          {dernier && (
            <>
              <circle cx={xPour(donnees.length - 1)} cy={yPour(dernier.cotisation)} r={4} fill="var(--series-1)" stroke="var(--color-surface)" strokeWidth={2} />
              <circle cx={xPour(donnees.length - 1)} cy={yPour(dernier.adhesion)} r={4} fill="var(--series-2)" stroke="var(--color-surface)" strokeWidth={2} />
              <text x={xPour(donnees.length - 1) + 8} y={yPour(dernier.cotisation)} dominantBaseline="middle" fontSize={11} fontWeight={700} className="fill-[var(--color-text)]">
                {euros(dernier.cotisation)}
              </text>
              <text x={xPour(donnees.length - 1) + 8} y={yPour(dernier.adhesion)} dominantBaseline="middle" fontSize={11} fontWeight={700} className="fill-[var(--color-text)]">
                {euros(dernier.adhesion)}
              </text>
            </>
          )}

          {donneeSurvolee && surIndex !== null && (
            <>
              <line x1={xPour(surIndex)} y1={HAUT} x2={xPour(surIndex)} y2={BAS} stroke="var(--color-text-muted)" strokeWidth={1} />
              <circle cx={xPour(surIndex)} cy={yPour(donneeSurvolee.cotisation)} r={5} fill="var(--series-1)" stroke="var(--color-surface)" strokeWidth={2} />
              <circle cx={xPour(surIndex)} cy={yPour(donneeSurvolee.adhesion)} r={5} fill="var(--series-2)" stroke="var(--color-surface)" strokeWidth={2} />
            </>
          )}
        </svg>

        {donneeSurvolee && surIndex !== null && (
          <div
            className="absolute top-1 pointer-events-none bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg shadow-lg px-3 py-2 text-xs"
            style={{
              left: `${positionTooltipPct}%`,
              transform: `translateX(${surIndex < donnees.length / 2 ? "8px" : "calc(-100% - 8px)"})`,
              minWidth: 120,
            }}
          >
            <div className="font-extrabold mb-1">{MOIS_LIBELLES[surIndex]}</div>
            <div className="flex justify-between gap-3">
              <span style={{ color: "var(--series-1)" }}>● Cotisations</span>
              <span className="font-bold text-[var(--color-text)]">{euros(donneeSurvolee.cotisation)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span style={{ color: "var(--series-2)" }}>● Adhésions</span>
              <span className="font-bold text-[var(--color-text)]">{euros(donneeSurvolee.adhesion)}</span>
            </div>
          </div>
        )}
      </div>
      <div className="flex justify-between text-[11px] text-[var(--color-text-muted)] px-0.5" style={{ marginLeft: MARGE_GAUCHE, marginRight: MARGE_DROITE }}>
        {MOIS_LIBELLES.map((m) => (
          <span key={m}>{m}</span>
        ))}
      </div>
    </div>
  );
}

function GraphiqueNiveau({ niveaux }: { niveaux: DonneesTableauDeBord["retardsParNiveau"] }) {
  const valeurs = ([1, 2, 3, 4] as const).map((n) => niveaux[String(n) as "1" | "2" | "3" | "4"] ?? 0);
  const max = Math.max(1, ...valeurs);
  const total = valeurs.reduce((s, v) => s + v, 0);
  // Gravité croissante du niveau 1 au niveau 4 : même teinte ambre/rouge que
  // partout ailleurs dans l'app, mais quatre intensités distinctes plutôt que
  // deux paires identiques, pour qu'un coup d'œil distingue bien les niveaux.
  const COULEURS: Record<1 | 2 | 3 | 4, string> = {
    1: "color-mix(in oklab, var(--color-warning) 55%, var(--color-surface-2))",
    2: "var(--color-warning)",
    3: "color-mix(in oklab, var(--color-danger) 70%, var(--color-warning))",
    4: "var(--color-danger)",
  };

  return (
    <div>
      <div className="flex justify-between items-baseline gap-2 mb-1 flex-wrap">
        <h2 className="text-base font-extrabold m-0">Retards par niveau</h2>
        <span className="text-xs font-bold text-[var(--color-text-muted)]">{total} compte(s)</span>
      </div>
      <p className="text-xs text-[var(--color-text-muted)] mb-3.5">Comptes actifs, du moins urgent (1) au plus urgent (4).</p>
      <div className="flex flex-col gap-2.5">
        {([1, 2, 3, 4] as const).map((niveau) => {
          const valeur = niveaux[String(niveau) as "1" | "2" | "3" | "4"] ?? 0;
          return (
            <Link
              key={niveau}
              to={`/comptes?niveau=${niveau}`}
              className="flex items-center gap-2.5 text-[var(--color-text)] no-underline"
            >
              <span className="w-[72px] flex-none text-xs font-bold text-[var(--color-text-muted)]">Niveau {niveau}</span>
              <span className="flex-1 bg-[var(--color-surface-2)] rounded-full h-2.5 overflow-hidden">
                <span
                  className="block h-full rounded-full"
                  style={{ background: COULEURS[niveau], width: valeur === 0 ? 0 : `${Math.max(4, (valeur / max) * 100)}%` }}
                />
              </span>
              <span className="w-6 flex-none text-right text-sm font-extrabold">{valeur}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function GraphiquePays({ donnees }: { donnees: DonneesTableauDeBord["repartitionPays"] }) {
  const max = Math.max(1, ...donnees.map((d) => d.nombre));
  return (
    <div>
      <h2 className="text-base font-extrabold m-0 mb-1">Répartition par pays</h2>
      <p className="text-xs text-[var(--color-text-muted)] mb-3.5">Comptes actifs, pays du titulaire.</p>
      <div className="flex flex-col gap-2.5">
        {donnees.map((d) => (
          <div key={d.pays} className="flex items-center gap-2.5">
            <span className="w-28 text-sm font-semibold truncate">{d.pays}</span>
            <div className="flex-1 bg-[var(--color-surface-2)] rounded-full h-2.5">
              <div className="bg-[var(--color-primary)] rounded-full h-2.5" style={{ width: `${(d.nombre / max) * 100}%` }} />
            </div>
            <span className="w-7 text-right text-sm font-bold">{d.nombre}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TableauDeBord({
  utilisateur,
  preferences,
  onModifierPreferences,
}: {
  utilisateur: Utilisateur;
  preferences: Preferences;
  onModifierPreferences: (p: Partial<Preferences>) => Promise<void>;
}) {
  const [donnees, setDonnees] = useState<DonneesTableauDeBord | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [exportEnCours, setExportEnCours] = useState<string | null>(null);

  const estTresorier = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";
  const estComptable = utilisateur.role === "Comptable";
  const estSecretaire = utilisateur.role === "Secretaire";

  async function exporterComptable(def: ExportComptable) {
    setExportEnCours(def.cle);
    try {
      const reponse = await api<Record<string, unknown>>(def.chemin);
      const lignes = (def.cheminDonnees ? reponse[def.cheminDonnees] : reponse.resultats) as Record<string, unknown>[];
      await exporterExcel({
        nomFichier: `${def.cle}.xlsx`,
        titre: def.libelle,
        colonnes: def.colonnes,
        lignes: lignes ?? [],
        typeAudit: `comptable_${def.cle}`,
      });
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de l'export.");
    } finally {
      setExportEnCours(null);
    }
  }

  useEffect(() => {
    if (estSecretaire) return;
    api<DonneesTableauDeBord>("/tableau-de-bord")
      .then(setDonnees)
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }, [estSecretaire]);

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-extrabold m-0">Tableau de bord</h1>
        {donnees && (
          <p className="text-xs text-[var(--color-text-muted)] mt-1">
            Dernière mise à jour : {new Date(donnees.derniereMiseAJour).toLocaleTimeString("fr-FR")}
          </p>
        )}
      </div>

      {estSecretaire && (
        <Card>
          <div className="text-xs font-bold text-[var(--color-primary)] uppercase tracking-wide">Tableau de bord — Secrétaire</div>
          <p className="mt-2.5 text-[15px]">Prochaines assemblées, dossiers ouverts, messages planifiés.</p>
          <p className="mt-2.5 text-xs text-[var(--color-text-muted)]">
            Détail livré avec les jalons correspondants (assemblées, dossiers de décès) — phases ultérieures.
          </p>
        </Card>
      )}

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}
      {!estSecretaire && !donnees && !erreur && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}

      {donnees && estTresorier && donnees.todo.length > 0 && (
        <div>
          <h2 className="text-lg font-bold m-0 mb-3">Que dois-je faire aujourd'hui ?</h2>
          <div className="flex flex-col gap-2">
            {donnees.todo.map((t) => (
              <Link
                key={t.cle}
                to={LIEN_PAR_CLE[t.cle] ?? "#"}
                className="flex justify-between items-center bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl px-4 py-3.5 text-[var(--color-text)]"
              >
                <span className="flex items-center gap-3 font-semibold">
                  <span>{t.icone}</span>
                  <span>{t.label}</span>
                </span>
                <span className="flex items-center gap-2.5">
                  <Badge statut="attention">{t.compte}</Badge>
                  <span className="text-[var(--color-text-muted)]">→</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {donnees && (estTresorier || utilisateur.role === "LectureSeule") && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {donnees.kpis.map((k) => (
              <Card key={k.label}>
                <div className="text-xs font-semibold text-[var(--color-text-muted)]">{k.label}</div>
                <div className="text-2xl font-extrabold mt-1">{k.valeur}</div>
                {k.tendance && (
                  <div className="text-xs font-bold mt-1" style={{ color: k.bonne ? "#006300" : "var(--color-danger)" }}>
                    {k.tendance}
                  </div>
                )}
              </Card>
            ))}
          </div>

          <Card>
            <GraphiqueEncaissements donnees={donnees.encaissementsParMois} />
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            <Card>
              <GraphiqueNiveau niveaux={donnees.retardsParNiveau} />
            </Card>
            <Card>
              <GraphiquePays donnees={donnees.repartitionPays} />
            </Card>
          </div>
        </>
      )}

      {donnees && estComptable && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <Card>
              <div className="text-xs font-semibold text-[var(--color-text-muted)]">Encaissements {donnees.annee}</div>
              <div className="text-2xl font-extrabold mt-1">
                {euros(donnees.comptable.encaissementsAnnee.cotisation + donnees.comptable.encaissementsAnnee.adhesion)}
              </div>
              <div className="text-xs text-[var(--color-text-muted)] mt-1">
                {euros(donnees.comptable.encaissementsAnnee.cotisation)} cotisations + {euros(donnees.comptable.encaissementsAnnee.adhesion)} adhésions
              </div>
            </Card>
            <Card>
              <div className="text-xs font-semibold text-[var(--color-text-muted)]">Écarts de caisse signalés</div>
              <div className="text-2xl font-extrabold mt-1" style={{ color: donnees.comptable.ecartsSignales > 0 ? "var(--color-warning)" : undefined }}>
                {donnees.comptable.ecartsSignales}
              </div>
            </Card>
            <Card>
              <div className="text-xs font-semibold text-[var(--color-text-muted)]">Comptes clos avec solde</div>
              <div className="text-2xl font-extrabold mt-1">{donnees.comptable.comptesClosAvecSolde.length}</div>
              <div className="text-xs text-[var(--color-text-muted)] mt-1">
                {euros(donnees.comptable.comptesClosAvecSolde.reduce((s, c) => s + c.solde, 0))} au total
              </div>
            </Card>
          </div>

          {donnees.comptable.remisesAvecEcart.length > 0 && (
            <Card>
              <h2 className="text-base font-extrabold m-0 mb-3">Remises en banque avec écart</h2>
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                    <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Date</th>
                    <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Déposé</th>
                    <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Attendu</th>
                    <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Écart</th>
                    <th className="py-1.5 border-b border-[var(--color-border)]">Motif</th>
                  </tr>
                </thead>
                <tbody>
                  {donnees.comptable.remisesAvecEcart.map((r, i) => (
                    <tr key={i}>
                      <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{r.date}</td>
                      <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-semibold">{euros(r.montant)}</td>
                      <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{euros(r.totalPaiements)}</td>
                      <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-bold text-[var(--color-danger)]">
                        {euros(r.montant - r.totalPaiements)}
                      </td>
                      <td className="py-1.5 border-b border-[var(--color-border)]">{r.ecartMotif}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          <Card>
            <h2 className="text-base font-extrabold m-0 mb-1">Exports en un clic</h2>
            <p className="text-xs text-[var(--color-text-muted)] mb-3.5">Fichier Excel généré dans le navigateur, consigné dans le journal d'audit.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {EXPORTS_COMPTABLE.map((def) => (
                <button
                  key={def.cle}
                  onClick={() => exporterComptable(def)}
                  disabled={exportEnCours === def.cle}
                  className="text-left bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-lg px-3.5 py-3 text-sm font-bold cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                >
                  ⬇ {exportEnCours === def.cle ? "Génération…" : def.libelle}
                </button>
              ))}
            </div>
          </Card>
        </>
      )}

      <Card className="max-w-md">
        <h2 className="text-base font-bold m-0 mb-3">Préférences d'affichage</h2>
        <div className="flex flex-col gap-4 text-sm">
          <label className="flex items-center justify-between font-semibold">
            Thème
            <select
              value={preferences.theme}
              onChange={(e) => onModifierPreferences({ theme: e.target.value as Preferences["theme"] })}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5"
            >
              <option value="auto">Automatique</option>
              <option value="clair">Clair</option>
              <option value="sombre">Sombre</option>
            </select>
          </label>
          <label className="flex items-center justify-between font-semibold">
            Taille du texte
            <select
              value={preferences.tailleTexte}
              onChange={(e) => onModifierPreferences({ tailleTexte: e.target.value as Preferences["tailleTexte"] })}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5"
            >
              <option value="petite">Petite</option>
              <option value="normale">Normale</option>
              <option value="grande">Grande</option>
            </select>
          </label>
          <label className="flex items-center justify-between font-semibold">
            Contraste renforcé
            <input
              type="checkbox"
              checked={preferences.contraste}
              onChange={(e) => onModifierPreferences({ contraste: e.target.checked })}
              className="w-4 h-4"
            />
          </label>
        </div>
      </Card>
    </div>
  );
}
