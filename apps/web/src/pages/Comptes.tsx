import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { BadgeNiveau } from "../components/ui/BadgeNiveau";
import { Button } from "../components/ui/Button";
import { api, ApiError } from "../lib/api";
import { exporterCSV, exporterExcel, type ColonneExport } from "../lib/exporter";
import type { Utilisateur } from "../hooks/useSession";

const COLONNES_EXPORT: ColonneExport[] = [
  { cle: "numero", titre: "N° compte" },
  { cle: "nomPayeur", titre: "Nom" },
  { cle: "prenomsPayeur", titre: "Prénoms" },
  { cle: "formule", titre: "Formule" },
  { cle: "statut", titre: "Statut" },
  { cle: "statutLabel", titre: "Statut de cotisation" },
  { cle: "telephone", titre: "Téléphone" },
  { cle: "telephone2", titre: "Téléphone 2" },
  { cle: "telephone3", titre: "Téléphone 3" },
  { cle: "telephone4", titre: "Téléphone 4" },
  { cle: "resteTotal", titre: "Reste", type: "montant" },
];

interface LigneCompte {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  formule: "Famille" | "Individuel";
  statut: string;
  telephone: string | null;
  telephone2: string | null;
  telephone3: string | null;
  telephone4: string | null;
  statutPaiement: string;
  statutLabel: string;
  niveau: number;
  moisRetard: number;
  resteTotal: number;
}

interface ReponseListe {
  page: number;
  taille: number;
  total: number;
  resultats: LigneCompte[];
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function badgeStatut(ligne: LigneCompte): { statut: "succes" | "attention" | "danger" | "neutre"; niveau: 1 | 2 | 3 | 4 | null; icone: string } {
  if (ligne.statut !== "Actif") return { statut: "neutre", niveau: null, icone: "●" };
  if (ligne.statutPaiement === "a_jour" || ligne.statutPaiement === "a_jour_avance") return { statut: "succes", niveau: null, icone: "●" };
  const niveau = Math.min(4, Math.max(1, ligne.niveau)) as 1 | 2 | 3 | 4;
  return { statut: niveau <= 2 ? "attention" : "danger", niveau, icone: niveau <= 2 ? "▲" : "■" };
}

function BadgeCompteStatut({ ligne, b }: { ligne: LigneCompte; b: ReturnType<typeof badgeStatut> }) {
  const libelle = (
    <>
      {b.icone} {ligne.statut !== "Actif" ? "Compte clos" : ligne.statutLabel}
    </>
  );
  if (b.niveau) return <BadgeNiveau niveau={b.niveau}>{libelle}</BadgeNiveau>;
  return <Badge statut={b.statut}>{libelle}</Badge>;
}

export function Comptes({ utilisateur }: { utilisateur: Utilisateur }) {
  const [donnees, setDonnees] = useState<ReponseListe | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [statut, setStatut] = useState("tous");
  const [formule, setFormule] = useState("tous");
  const [niveau, setNiveau] = useState("tous");
  const [fraisAdhesionARegler, setFraisAdhesionARegler] = useState(false);
  const [vue, setVue] = useState<"tableau" | "cartes">("tableau");
  const [page, setPage] = useState(1);
  const [exportEnCours, setExportEnCours] = useState(false);

  const peutEcrire = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";
  const peutExporter = utilisateur.role !== "LectureSeule";

  const statutPaiement = fraisAdhesionARegler ? "adhesion_a_regler" : "tous";

  async function exporter(format: "csv" | "excel") {
    setExportEnCours(true);
    try {
      const params = new URLSearchParams({ recherche, statut, formule, niveau, statutPaiement });
      const reponse = await api<{ resultats: Record<string, unknown>[] }>(`/exports/comptes?${params}`);
      const options = {
        nomFichier: `comptes.${format === "csv" ? "csv" : "xlsx"}`,
        titre: "Comptes",
        colonnes: COLONNES_EXPORT,
        lignes: reponse.resultats,
        typeAudit: "comptes",
        filtres: { recherche, statut, formule, niveau, statutPaiement },
      };
      if (format === "csv") await exporterCSV(options);
      else await exporterExcel(options);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de l'export.");
    } finally {
      setExportEnCours(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams({ recherche, statut, formule, niveau, statutPaiement, page: String(page), taille: "25" });
    api<ReponseListe>(`/comptes?${params}`)
      .then(setDonnees)
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }, [recherche, statut, formule, niveau, statutPaiement, page]);

  const totalPages = donnees ? Math.max(1, Math.ceil(donnees.total / donnees.taille)) : 1;

  return (
    <div className="max-w-5xl flex flex-col gap-5">
      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold m-0">Comptes</h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-1">{donnees?.total ?? "…"} compte(s)</p>
          <div className="flex gap-2 mt-2 flex-wrap">
            {utilisateur.role !== "LectureSeule" && (
              <Link to="/listing-adherents">
                <Button variante="secondaire">Listing des adhérents</Button>
              </Link>
            )}
            {["Administrateur", "Tresorier", "Comptable"].includes(utilisateur.role) && (
              <>
                <Link to="/grille-mensuelle">
                  <Button variante="secondaire">Grille mensuelle</Button>
                </Link>
                <Link to="/rapport-retards">
                  <Button variante="secondaire">Rapport des retards</Button>
                </Link>
              </>
            )}
            {(utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier") && (
              <Link to="/comptes-adherents">
                <Button variante="secondaire">Accès espace adhérent</Button>
              </Link>
            )}
            {(utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier") && (
              <Link to="/rapport-import">
                <Button variante="secondaire">Rapport d'import</Button>
              </Link>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          {peutExporter && (
            <>
              <Button variante="secondaire" onClick={() => exporter("csv")} disabled={exportEnCours}>
                ⬇ CSV
              </Button>
              <Button variante="secondaire" onClick={() => exporter("excel")} disabled={exportEnCours}>
                ⬇ Excel
              </Button>
            </>
          )}
          {peutEcrire && (
            <Link to="/comptes/nouveau">
              <Button>+ Nouveau compte</Button>
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-3.5">
        <div className="flex-1 min-w-[200px] flex items-center gap-2 border border-[var(--color-border)] rounded-lg px-3 py-2">
          <span className="text-[var(--color-text-muted)]">🔎</span>
          <input
            placeholder="N° de compte, nom…"
            value={recherche}
            onChange={(e) => {
              setPage(1);
              setRecherche(e.target.value);
            }}
            className="flex-1 border-none outline-none text-sm bg-transparent"
          />
        </div>
        <select
          value={statut}
          onChange={(e) => {
            setPage(1);
            setStatut(e.target.value);
          }}
          className="text-sm rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-2"
        >
          <option value="tous">Tous les statuts</option>
          <option value="actif">Actif</option>
          <option value="clos">Clos</option>
        </select>
        <select
          value={formule}
          onChange={(e) => {
            setPage(1);
            setFormule(e.target.value);
          }}
          className="text-sm rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-2"
        >
          <option value="tous">Toutes formules</option>
          <option value="Famille">Famille</option>
          <option value="Individuel">Individuel</option>
        </select>
        <select
          value={niveau}
          onChange={(e) => {
            setPage(1);
            setNiveau(e.target.value);
          }}
          className="text-sm rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-2"
        >
          <option value="tous">Tous niveaux</option>
          <option value="0">À jour</option>
          <option value="1">Niveau 1</option>
          <option value="2">Niveau 2</option>
          <option value="3">Niveau 3</option>
          <option value="4">Niveau 4</option>
        </select>
        <button
          onClick={() => {
            setPage(1);
            setFraisAdhesionARegler((v) => !v);
          }}
          className={`text-sm rounded-lg border px-3 py-2 font-semibold ${
            fraisAdhesionARegler
              ? "bg-[var(--color-warning)] text-white border-[var(--color-warning)]"
              : "border-[var(--color-border)]"
          }`}
        >
          ▲ Frais d'adhésion à régler
        </button>
        <div className="hidden sm:flex gap-1.5 ml-auto" title="Sur téléphone, l'affichage en cartes est toujours utilisé.">
          <button
            onClick={() => setVue("tableau")}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold ${vue === "tableau" ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]" : "border-[var(--color-border)]"}`}
          >
            ☰ Tableau
          </button>
          <button
            onClick={() => setVue("cartes")}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-bold ${vue === "cartes" ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]" : "border-[var(--color-border)]"}`}
          >
            ▦ Cartes
          </button>
        </div>
      </div>

      {erreur && <div className="text-sm text-[var(--color-danger)]">{erreur}</div>}
      {!donnees && !erreur && <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>}

      {donnees && donnees.resultats.length === 0 && (
        <div className="text-sm text-[var(--color-text-muted)] bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-6 text-center">
          Aucun compte ne correspond à ces filtres.
        </div>
      )}

      {donnees && donnees.resultats.length > 0 && (
        <div
          className={
            vue === "tableau"
              ? "hidden sm:block bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto"
              : "hidden bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-x-auto"
          }
        >
          <table className="w-full border-collapse">
            <thead>
              <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                <th className="py-2 px-3 border-b border-[var(--color-border)]">N°</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Titulaire</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Formule</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Statut</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]">Reste</th>
                <th className="py-2 px-3 border-b border-[var(--color-border)]"></th>
              </tr>
            </thead>
            <tbody>
              {donnees.resultats.map((c) => {
                const b = badgeStatut(c);
                return (
                  <tr key={c.numero}>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] font-mono text-sm">{c.numero}</td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm font-semibold">
                      {c.nomPayeur} {c.prenomsPayeur}
                    </td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">{c.formule}</td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)]">
                      <BadgeCompteStatut ligne={c} b={b} />
                    </td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm font-bold">
                      {c.resteTotal > 0 ? euros(c.resteTotal) : "—"}
                    </td>
                    <td className="py-2.5 px-3 border-b border-[var(--color-border)] text-sm">
                      <Link to={`/comptes/${c.numero}`}>Voir →</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {donnees && donnees.resultats.length > 0 && (
        <div className={vue === "cartes" ? "grid grid-cols-1 sm:grid-cols-2 gap-3.5" : "grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:hidden"}>
          {donnees.resultats.map((c) => {
            const b = badgeStatut(c);
            return (
              <Link
                key={c.numero}
                to={`/comptes/${c.numero}`}
                className="block bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4 text-[var(--color-text)]"
              >
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="font-bold">
                      {c.nomPayeur} {c.prenomsPayeur}
                    </div>
                    <div className="font-mono text-xs text-[var(--color-text-muted)] mt-0.5">
                      N° {c.numero} · {c.formule}
                    </div>
                  </div>
                  <BadgeCompteStatut ligne={c} b={b} />
                </div>
                <div className="text-sm text-[var(--color-text-muted)] mt-2.5">
                  Reste <span className="font-bold text-[var(--color-text)]">{c.resteTotal > 0 ? euros(c.resteTotal) : "—"}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {donnees && totalPages > 1 && (
        <div className="flex justify-center gap-2 items-center text-sm">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="disabled:opacity-40 font-semibold">
            ← Précédent
          </button>
          <span className="text-[var(--color-text-muted)]">
            Page {page} / {totalPages}
          </span>
          <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="disabled:opacity-40 font-semibold">
            Suivant →
          </button>
        </div>
      )}
    </div>
  );
}
