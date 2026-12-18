import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { DemandesDocumentsCompte } from "../components/DemandesDocumentsCompte";
import { api, ApiError } from "../lib/api";
import { exporterCSV, exporterExcel, type ColonneExport } from "../lib/exporter";
import type { Utilisateur } from "../hooks/useSession";

interface Personne {
  id: number;
  role: string;
  sexe: string | null;
  nom: string;
  prenom: string;
  pays: string | null;
  dateNaissance: string | null;
  age: number | null;
  dateDeces: string | null;
  obsequesRapatriement: string | null;
  lienParente: "Enfant" | "Conjoint" | "Parent" | "Autre" | null;
  statutEligibiliteDependant: "Eligible" | "NonEligible" | "SursisAccorde" | "Regularisee" | "Exclue";
}

interface PaiementLigne {
  id: number;
  type: string;
  moisConcerne: string | null;
  datePaiement: string | null;
  montant: number;
  mode: string;
  statut: string;
  origine: string;
}

interface Detail {
  moisRef: string;
  tarif: number;
  du: number;
  paye: number;
  resteCotisations: number;
  adhesionDue: number;
  adhesionPayee: number;
  resteAdhesion: number;
  resteTotal: number;
  moisRetard: number;
  statutLabel: string;
  niveau: number;
  tropPercu: number;
}

interface FicheCompteData {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  formule: "Famille" | "Individuel";
  statut: string;
  debutCotisation: string;
  finCotisation: string | null;
  fraisAdhesionDus: number;
  telephone: string | null;
  telephone2: string | null;
  telephone3: string | null;
  telephone4: string | null;
  email: string | null;
  canalPrefere: string | null;
  consentementService: boolean;
  consentementAnnonces: boolean;
  remarque: string | null;
  demandeCoordonneesEnAttente: {
    id: number;
    telephone: string | null;
    telephone2: string | null;
    telephone3: string | null;
    telephone4: string | null;
    email: string | null;
    creeLe: string;
  } | null;
  detail: Detail;
  personnes: Personne[];
  paiements: PaiementLigne[];
}

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

/** Date complète année/mois/jour (jamais tronquée au mois seul). */
function dateComplete(date: string | null): string {
  if (!date) return "—";
  const [annee, mois, jour] = date.slice(0, 10).split("-");
  return `${annee}/${mois}/${jour}`;
}

/**
 * Pour l'Adhésion (et "Autre"), moisConcerne porte parfois une vraie date
 * précise (ex. versements échelonnés saisis à leur date réelle), parfois
 * seulement une année connue par l'import en l'absence de jour précis — dans
 * ce dernier cas, le mois/jour est un placeholder "01/01" posé par l'import,
 * pas une vraie date, et l'afficher donnerait l'impression trompeuse d'un
 * jour d'adhésion précis. On distingue les deux par ce placeholder exact.
 */
function dateMoisConcerne(type: string, date: string | null): string {
  if (!date) return "—";
  if (type === "Cotisation") return dateComplete(date);
  const estAnneeSeuleConnue = /-01-01$/.test(date.slice(0, 10));
  return estAnneeSeuleConnue ? date.slice(0, 4) : dateComplete(date);
}

const MOIS_LIBELLES = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];

const COLONNES_EXPORT_PAIEMENTS: ColonneExport[] = [
  { cle: "periode", titre: "Mois concerné" },
  { cle: "dateReelle", titre: "Date réelle" },
  { cle: "type", titre: "Type" },
  { cle: "montant", titre: "Montant", type: "montant" },
  { cle: "statut", titre: "Statut" },
  { cle: "mode", titre: "Mode" },
  { cle: "origine", titre: "Origine" },
];

function construireGrille(donnees: FicheCompteData, annee: number) {
  return MOIS_LIBELLES.map((libelle, i) => {
    const mois = `${annee}-${String(i + 1).padStart(2, "0")}-01`;
    const paiement = donnees.paiements.find((p) => p.type === "Cotisation" && p.moisConcerne === mois && p.statut === "valide");
    const dansPeriode = mois >= donnees.debutCotisation && (!donnees.finCotisation || mois <= donnees.finCotisation);
    const atteint = mois <= donnees.detail.moisRef;

    if (paiement) return { libelle, montant: euros(paiement.montant), bg: "var(--color-success-bg)", fg: "var(--color-success)" };
    if (dansPeriode && atteint) return { libelle, montant: euros(donnees.detail.tarif), bg: "var(--color-danger-bg)", fg: "var(--color-danger)" };
    return { libelle, montant: "·", bg: "var(--color-surface-2)", fg: "var(--color-text-muted)" };
  });
}

export function FicheCompte({ utilisateur }: { utilisateur: Utilisateur }) {
  const { numero } = useParams();
  const navigate = useNavigate();
  const [donnees, setDonnees] = useState<FicheCompteData | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [annee, setAnnee] = useState(new Date().getFullYear());
  const [editionCoordonnees, setEditionCoordonnees] = useState(false);
  const [brouillon, setBrouillon] = useState<Partial<FicheCompteData>>({});
  const [clotureOuverte, setClotureOuverte] = useState(false);
  const [motifCloture, setMotifCloture] = useState("Abandon");
  const [finClotureMois, setFinClotureMois] = useState("");
  const [signalementOuvertId, setSignalementOuvertId] = useState<number | null>(null);
  const [dateDecesSaisie, setDateDecesSaisie] = useState("");
  const [coordonneesActionEnCours, setCoordonneesActionEnCours] = useState(false);
  const [refusCoordonneesOuvert, setRefusCoordonneesOuvert] = useState(false);
  const [motifRefusCoordonnees, setMotifRefusCoordonnees] = useState("");
  const [editionIdentite, setEditionIdentite] = useState(false);
  const [nomIdentite, setNomIdentite] = useState("");
  const [prenomsIdentite, setPrenomsIdentite] = useState("");
  const [identiteActionEnCours, setIdentiteActionEnCours] = useState(false);
  const [editionFraisAdhesion, setEditionFraisAdhesion] = useState(false);
  const [fraisAdhesionSaisie, setFraisAdhesionSaisie] = useState("");
  const [fraisAdhesionActionEnCours, setFraisAdhesionActionEnCours] = useState(false);
  const [renumerotationOuverte, setRenumerotationOuverte] = useState(false);
  const [nouveauNumero, setNouveauNumero] = useState("");
  const [renumerotationActionEnCours, setRenumerotationActionEnCours] = useState(false);

  const peutEcrire = utilisateur.role === "Administrateur" || utilisateur.role === "Tresorier";
  // Domaine "dossiers_deces" (section 3) : Administrateur et Secrétaire uniquement.
  const peutGererDeces = utilisateur.role === "Administrateur" || utilisateur.role === "Secretaire";
  const peutExporter = utilisateur.role !== "LectureSeule";
  const [exportEnCours, setExportEnCours] = useState(false);

  async function exporterPaiements(format: "csv" | "excel") {
    if (!donnees) return;
    setExportEnCours(true);
    try {
      const options = {
        nomFichier: `cotisations_compte_${donnees.numero}.${format === "csv" ? "csv" : "xlsx"}`,
        titre: `Historique des paiements — compte ${donnees.numero} (${donnees.nomPayeur} ${donnees.prenomsPayeur})`,
        colonnes: COLONNES_EXPORT_PAIEMENTS,
        lignes: donnees.paiements.map((p) => ({
          periode: dateMoisConcerne(p.type, p.moisConcerne),
          dateReelle: dateComplete(p.datePaiement),
          type: p.type,
          montant: p.montant,
          statut: p.statut,
          mode: p.mode,
          origine: p.origine,
        })),
        typeAudit: "paiements_compte",
        filtres: { compteNumero: donnees.numero },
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
    api<FicheCompteData>(`/comptes/${numero}`)
      .then(setDonnees)
      .catch((e) => setErreur(e instanceof ApiError ? e.message : "Erreur de chargement."));
  }, [numero]);

  const grille = useMemo(() => (donnees ? construireGrille(donnees, annee) : []), [donnees, annee]);

  // Dû / Payé / Reste recalculés pour l'année choisie (jamais figés sur la situation globale) :
  // seuls les mois de la période de cotisation déjà atteints comptent comme dus, les paiements
  // comptent pour le mois qu'ils couvrent, quelle que soit la date de leur saisie.
  const statsAnnee = useMemo(() => {
    if (!donnees) return { du: 0, paye: 0, reste: 0 };
    let du = 0;
    let paye = 0;
    for (let m = 1; m <= 12; m++) {
      const mois = `${annee}-${String(m).padStart(2, "0")}-01`;
      const dansPeriode = mois >= donnees.debutCotisation && (!donnees.finCotisation || mois <= donnees.finCotisation);
      if (dansPeriode && mois <= donnees.detail.moisRef) du += donnees.detail.tarif;
      const paiement = donnees.paiements.find((p) => p.type === "Cotisation" && p.moisConcerne === mois && p.statut === "valide");
      if (paiement) paye += paiement.montant;
    }
    return { du, paye, reste: Math.max(0, du - paye) };
  }, [donnees, annee]);

  if (erreur) return <div className="text-sm text-[var(--color-danger)]">{erreur}</div>;
  if (!donnees) return <div className="text-sm text-[var(--color-text-muted)]">Chargement…</div>;

  async function enregistrerCoordonnees() {
    await api(`/comptes/${numero}`, { method: "PUT", body: JSON.stringify(brouillon) });
    setDonnees({ ...donnees, ...brouillon } as FicheCompteData);
    setEditionCoordonnees(false);
  }

  async function enregistrerIdentite() {
    if (!nomIdentite.trim() || !prenomsIdentite.trim()) return;
    setIdentiteActionEnCours(true);
    try {
      const maj = { nomPayeur: nomIdentite.trim(), prenomsPayeur: prenomsIdentite.trim() };
      await api(`/comptes/${numero}`, { method: "PUT", body: JSON.stringify(maj) });
      setDonnees({ ...donnees, ...maj } as FicheCompteData);
      setEditionIdentite(false);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la modification.");
    } finally {
      setIdentiteActionEnCours(false);
    }
  }

  async function enregistrerFraisAdhesion() {
    const valeur = Number(fraisAdhesionSaisie.replace(",", "."));
    if (!Number.isFinite(valeur) || valeur < 0) return;
    setFraisAdhesionActionEnCours(true);
    try {
      await api(`/comptes/${numero}`, { method: "PUT", body: JSON.stringify({ fraisAdhesionDus: Math.round(valeur * 100) }) });
      // Un simple merge ne suffit pas : `detail` (reste, statut, niveau de
      // relance...) est recalculé côté serveur à partir de fraisAdhesionDus,
      // il faut donc recharger la fiche en entier pour qu'il reste cohérent.
      const fraiches = await api<FicheCompteData>(`/comptes/${numero}`);
      setDonnees(fraiches);
      setEditionFraisAdhesion(false);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la modification.");
    } finally {
      setFraisAdhesionActionEnCours(false);
    }
  }

  async function confirmerRenumerotation() {
    const valeur = Number(nouveauNumero);
    if (!Number.isInteger(valeur) || valeur < 100000 || valeur > 999999) return;
    setRenumerotationActionEnCours(true);
    try {
      await api(`/comptes/${numero}/renumeroter`, { method: "POST", body: JSON.stringify({ nouveauNumero: valeur }) });
      setRenumerotationOuverte(false);
      setNouveauNumero("");
      navigate(`/comptes/${valeur}`, { replace: true });
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la renumérotation.");
    } finally {
      setRenumerotationActionEnCours(false);
    }
  }

  async function confirmerCloture() {
    await api(`/comptes/${numero}/cloturer`, {
      method: "POST",
      body: JSON.stringify({ statut: motifCloture, finCotisation: finClotureMois ? `${finClotureMois}-01` : null }),
    });
    const maj = await api<FicheCompteData>(`/comptes/${numero}`);
    setDonnees(maj);
    setClotureOuverte(false);
  }

  async function reactiver() {
    await api(`/comptes/${numero}/reactiver`, { method: "POST" });
    const maj = await api<FicheCompteData>(`/comptes/${numero}`);
    setDonnees(maj);
  }

  async function signalerDeces(personneId: number) {
    if (!dateDecesSaisie) return;
    await api("/dossiers-deces/signaler", { method: "POST", body: JSON.stringify({ personneId, dateDeces: dateDecesSaisie }) });
    setSignalementOuvertId(null);
    setDateDecesSaisie("");
    const maj = await api<FicheCompteData>(`/comptes/${numero}`);
    setDonnees(maj);
  }

  async function definirLienParente(personneId: number, lienParente: string) {
    await api(`/comptes/personnes/${personneId}/lien-parente`, { method: "PUT", body: JSON.stringify({ lienParente }) });
    const maj = await api<FicheCompteData>(`/comptes/${numero}`);
    setDonnees(maj);
  }

  async function validerDemandeCoordonnees(id: number) {
    setCoordonneesActionEnCours(true);
    try {
      await api(`/comptes/${numero}/coordonnees/valider`, { method: "POST", body: JSON.stringify({ id }) });
      const maj = await api<FicheCompteData>(`/comptes/${numero}`);
      setDonnees(maj);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors de la validation.");
    } finally {
      setCoordonneesActionEnCours(false);
    }
  }

  async function refuserDemandeCoordonnees(id: number) {
    if (!motifRefusCoordonnees.trim()) return;
    setCoordonneesActionEnCours(true);
    try {
      await api(`/comptes/${numero}/coordonnees/refuser`, { method: "POST", body: JSON.stringify({ id, motif: motifRefusCoordonnees.trim() }) });
      const maj = await api<FicheCompteData>(`/comptes/${numero}`);
      setDonnees(maj);
      setRefusCoordonneesOuvert(false);
      setMotifRefusCoordonnees("");
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur lors du refus.");
    } finally {
      setCoordonneesActionEnCours(false);
    }
  }

  const estClos = donnees.statut !== "Actif";

  return (
    <div className="max-w-3xl flex flex-col gap-5">
      <button onClick={() => navigate("/comptes")} className="text-sm font-semibold self-start bg-transparent border-none cursor-pointer text-[var(--color-primary)]">
        ← Retour aux comptes
      </button>

      <div className="flex justify-between items-start gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-sm text-[var(--color-text-muted)]">N° {donnees.numero}</span>
            {peutEcrire && !renumerotationOuverte && (
              <button
                onClick={() => {
                  setNouveauNumero(String(donnees.numero));
                  setRenumerotationOuverte(true);
                }}
                className="text-xs font-bold text-[var(--color-primary)] bg-transparent border-none cursor-pointer"
              >
                Renuméroter
              </button>
            )}
          </div>
          {renumerotationOuverte && (
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <input
                value={nouveauNumero}
                onChange={(e) => setNouveauNumero(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="Nouveau N° (6 chiffres)"
                className="text-sm px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] font-mono w-[170px]"
              />
              <button
                onClick={confirmerRenumerotation}
                disabled={nouveauNumero.length !== 6 || renumerotationActionEnCours}
                className="text-xs font-bold text-white bg-[var(--color-primary)] rounded-lg px-2.5 py-1.5 border-none cursor-pointer disabled:opacity-50"
              >
                Confirmer
              </button>
              <button
                onClick={() => {
                  setRenumerotationOuverte(false);
                  setNouveauNumero("");
                }}
                className="text-xs font-bold text-[var(--color-text-muted)] bg-transparent border-none cursor-pointer"
              >
                Annuler
              </button>
            </div>
          )}

          {!editionIdentite ? (
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <h1 className="text-2xl font-extrabold m-0">
                {donnees.nomPayeur} {donnees.prenomsPayeur}
              </h1>
              {peutEcrire && (
                <button
                  onClick={() => {
                    setNomIdentite(donnees.nomPayeur);
                    setPrenomsIdentite(donnees.prenomsPayeur);
                    setEditionIdentite(true);
                  }}
                  className="text-xs font-bold text-[var(--color-primary)] bg-transparent border-none cursor-pointer"
                >
                  Modifier
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <input
                value={nomIdentite}
                onChange={(e) => setNomIdentite(e.target.value)}
                placeholder="Nom"
                className="text-sm px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] font-semibold w-[160px]"
              />
              <input
                value={prenomsIdentite}
                onChange={(e) => setPrenomsIdentite(e.target.value)}
                placeholder="Prénom(s)"
                className="text-sm px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] font-semibold w-[160px]"
              />
              <button
                onClick={enregistrerIdentite}
                disabled={!nomIdentite.trim() || !prenomsIdentite.trim() || identiteActionEnCours}
                className="text-xs font-bold text-white bg-[var(--color-primary)] rounded-lg px-2.5 py-1.5 border-none cursor-pointer disabled:opacity-50"
              >
                Confirmer
              </button>
              <button
                onClick={() => setEditionIdentite(false)}
                className="text-xs font-bold text-[var(--color-text-muted)] bg-transparent border-none cursor-pointer"
              >
                Annuler
              </button>
            </div>
          )}

          <div className="flex gap-2 mt-2 flex-wrap">
            <Badge statut="neutre">{donnees.formule}</Badge>
            <Badge statut={estClos ? "neutre" : donnees.detail.niveau === 0 ? "succes" : donnees.detail.niveau <= 2 ? "attention" : "danger"}>
              {estClos ? `Compte clos (${donnees.statut})` : donnees.detail.statutLabel}
            </Badge>
          </div>
        </div>
        {peutEcrire && (
          <div className="flex gap-2 flex-wrap">
            {estClos ? (
              <Button variante="secondaire" onClick={reactiver}>
                Réactiver le compte
              </Button>
            ) : (
              <Button variante="danger" onClick={() => setClotureOuverte(true)}>
                Clôturer le compte
              </Button>
            )}
          </div>
        )}
      </div>

      {clotureOuverte && (
        <div className="bg-[var(--color-danger-bg)] border border-[var(--color-danger)] rounded-2xl p-5">
          <h2 className="text-base font-extrabold m-0 mb-2 text-[var(--color-danger)]">Clôturer le compte N° {donnees.numero} ?</h2>
          <p className="text-sm m-0 mb-3.5">
            Effet : le compte ne sera plus relancé ; son solde restera visible dans le rapport des comptes clos ; tout paiement reçu
            au-delà du dernier mois couvert sera signalé comme trop-perçu. Réversible via « Réactiver le compte ».
          </p>
          <div className="flex gap-3 flex-wrap mb-3.5">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Motif
              <select
                value={motifCloture}
                onChange={(e) => setMotifCloture(e.target.value)}
                className="border border-[var(--color-border)] rounded-lg px-2.5 py-2"
              >
                <option value="Abandon">Abandon</option>
                <option value="Décédé">Décès</option>
                <option value="Exclu">Exclusion</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Dernier mois couvert
              <input
                type="month"
                value={finClotureMois}
                onChange={(e) => setFinClotureMois(e.target.value)}
                className="border border-[var(--color-border)] rounded-lg px-2.5 py-2"
              />
            </label>
          </div>
          <div className="flex gap-2.5">
            <Button variante="secondaire" onClick={() => setClotureOuverte(false)}>
              Annuler
            </Button>
            <Button variante="danger" onClick={confirmerCloture}>
              Confirmer la clôture
            </Button>
          </div>
        </div>
      )}

      <div className="flex justify-between items-center flex-wrap gap-2">
        <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wide">Situation sur l'année</span>
        <select value={annee} onChange={(e) => setAnnee(Number(e.target.value))} className="text-sm border border-[var(--color-border)] rounded-lg px-2 py-1.5">
          {[annee - 1, annee, annee + 1].map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4">
          <div className="text-xs font-semibold text-[var(--color-text-muted)]">Dû ({annee})</div>
          <div className="text-xl font-extrabold mt-1">{euros(statsAnnee.du)}</div>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4">
          <div className="text-xs font-semibold text-[var(--color-text-muted)]">Payé ({annee})</div>
          <div className="text-xl font-extrabold mt-1">{euros(statsAnnee.paye)}</div>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4">
          <div className="text-xs font-semibold text-[var(--color-danger)]">Reste ({annee})</div>
          <div className="text-xl font-extrabold mt-1 text-[var(--color-danger)]">{euros(statsAnnee.reste)}</div>
        </div>
        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4">
          <div className="text-xs font-semibold text-[var(--color-text-muted)]">Niveau de relance (actuel)</div>
          <div className="text-xl font-extrabold mt-1">{donnees.detail.niveau}</div>
        </div>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4">
        <div className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wide mb-2">Frais d'adhésion</div>
        {!editionFraisAdhesion ? (
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xl font-extrabold">{euros(donnees.fraisAdhesionDus)}</span>
            <span className="text-sm text-[var(--color-text-muted)]">
              dû — {euros(donnees.detail.adhesionPayee)} payé, reste {euros(donnees.detail.resteAdhesion)}
            </span>
            {peutEcrire && (
              <button
                onClick={() => {
                  setFraisAdhesionSaisie(String(donnees.fraisAdhesionDus / 100).replace(".", ","));
                  setEditionFraisAdhesion(true);
                }}
                className="text-xs font-bold text-[var(--color-primary)] bg-transparent border-none cursor-pointer"
              >
                Modifier
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            <input
              value={fraisAdhesionSaisie}
              onChange={(e) => setFraisAdhesionSaisie(e.target.value)}
              placeholder="0,00"
              inputMode="decimal"
              className="text-sm px-2.5 py-1.5 rounded-lg border border-[var(--color-border)] font-semibold w-[110px]"
            />
            <Button
              onClick={enregistrerFraisAdhesion}
              disabled={!fraisAdhesionSaisie.trim() || fraisAdhesionActionEnCours}
            >
              Confirmer
            </Button>
            <button
              onClick={() => setEditionFraisAdhesion(false)}
              className="text-xs font-bold text-[var(--color-text-muted)] bg-transparent border-none cursor-pointer"
            >
              Annuler
            </button>
          </div>
        )}
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
        <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
          <h2 className="text-base font-extrabold m-0">Grille annuelle</h2>
          <span className="text-sm font-bold text-[var(--color-text-muted)]">{annee}</span>
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {grille.map((m) => (
            <div
              key={m.libelle}
              style={{ background: m.bg, color: m.fg }}
              className="aspect-square rounded-lg flex flex-col items-center justify-center text-xs font-bold gap-0.5"
            >
              <span>{m.libelle}</span>
              <span>{m.montant}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
        <h2 className="text-base font-extrabold m-0 mb-3">Personnes rattachées</h2>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Rôle</th>
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Nom</th>
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Âge</th>
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Pays</th>
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Lien</th>
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Statut</th>
              {peutGererDeces && <th className="py-1.5 border-b border-[var(--color-border)]"></th>}
            </tr>
          </thead>
          <tbody>
            {donnees.personnes.map((p) => (
              <Fragment key={p.id}>
                <tr>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{p.role}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-semibold">
                    {p.nom} {p.prenom}
                  </td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{p.age ?? "—"}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{p.pays ?? "—"}</td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">
                    {p.role === "Personne à charge" ? (
                      peutEcrire ? (
                        <select
                          value={p.lienParente ?? ""}
                          onChange={(e) => definirLienParente(p.id, e.target.value)}
                          className="px-1.5 py-1 rounded-lg border border-[var(--color-border)] text-xs"
                        >
                          <option value="">—</option>
                          <option value="Enfant">Enfant</option>
                          <option value="Conjoint">Conjoint</option>
                          <option value="Parent">Parent</option>
                          <option value="Autre">Autre</option>
                        </select>
                      ) : (
                        (p.lienParente ?? "—")
                      )
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">
                    {p.dateDeces ? (
                      <Badge statut="neutre">Décédé</Badge>
                    ) : p.statutEligibiliteDependant && p.statutEligibiliteDependant !== "Eligible" ? (
                      <Link to="/eligibilite-dependants" className="no-underline">
                        <Badge statut={p.statutEligibiliteDependant === "Regularisee" ? "succes" : p.statutEligibiliteDependant === "SursisAccorde" ? "attention" : "danger"}>
                          {p.statutEligibiliteDependant === "NonEligible"
                            ? "Non éligible (21 ans)"
                            : p.statutEligibiliteDependant === "SursisAccorde"
                              ? "En sursis"
                              : p.statutEligibiliteDependant === "Regularisee"
                                ? "Régularisé"
                                : "Exclu"}
                        </Badge>
                      </Link>
                    ) : (
                      <Badge statut="succes">Vivant</Badge>
                    )}
                  </td>
                  {peutGererDeces && (
                    <td className="py-1.5 border-b border-[var(--color-border)] text-right">
                      {p.dateDeces ? (
                        <a href={`/dossiers-deces?compte=${numero}`} className="text-xs font-bold text-[var(--color-primary)] no-underline">
                          Voir le dossier →
                        </a>
                      ) : (
                        <button
                          onClick={() => setSignalementOuvertId(signalementOuvertId === p.id ? null : p.id)}
                          className="text-xs font-bold text-[var(--color-danger)] bg-transparent border-none cursor-pointer"
                        >
                          Signaler un décès
                        </button>
                      )}
                    </td>
                  )}
                </tr>
                {signalementOuvertId === p.id && (
                  <tr>
                    <td colSpan={7} className="bg-[var(--color-danger-bg)] py-2.5 px-3 border-b border-[var(--color-border)]">
                      <div className="flex gap-2.5 items-end flex-wrap">
                        <label className="flex flex-col gap-1 text-xs font-semibold">
                          Date de décès
                          <input
                            type="date"
                            value={dateDecesSaisie}
                            onChange={(e) => setDateDecesSaisie(e.target.value)}
                            className="text-sm px-2.5 py-1.5 rounded-lg border border-[var(--color-border)]"
                          />
                        </label>
                        <Button variante="secondaire" onClick={() => setSignalementOuvertId(null)}>
                          Annuler
                        </Button>
                        <Button variante="danger" onClick={() => signalerDeces(p.id)} disabled={!dateDecesSaisie}>
                          Confirmer et créer le dossier
                        </Button>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <DemandesDocumentsCompte compteNumero={donnees.numero} peutEcrire={peutEcrire} />

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-base font-extrabold m-0">Coordonnées</h2>
          {peutEcrire && !editionCoordonnees && (
            <button
              onClick={() => {
                setBrouillon(donnees);
                setEditionCoordonnees(true);
              }}
              className="text-sm font-bold text-[var(--color-primary)] bg-transparent border-none cursor-pointer"
            >
              Modifier
            </button>
          )}
        </div>
        {donnees.demandeCoordonneesEnAttente && (
          <div className="mb-3.5 p-3.5 rounded-xl bg-[var(--color-warning-bg)] flex flex-col gap-2">
            <div className="text-sm font-bold text-[var(--color-warning)]">Demande de modification de coordonnées</div>
            <div className="text-sm">
              {[
                donnees.demandeCoordonneesEnAttente.telephone,
                donnees.demandeCoordonneesEnAttente.telephone2,
                donnees.demandeCoordonneesEnAttente.telephone3,
                donnees.demandeCoordonneesEnAttente.telephone4,
              ]
                .filter(Boolean)
                .map((tel, i) => (
                  <div key={i}>{i === 0 ? "Téléphone proposé" : `Téléphone ${i + 1} proposé`} : {tel}</div>
                ))}
              {donnees.demandeCoordonneesEnAttente.email && <div>E-mail proposé : {donnees.demandeCoordonneesEnAttente.email}</div>}
            </div>
            {peutEcrire && !refusCoordonneesOuvert && (
              <div className="flex gap-2">
                <Button onClick={() => validerDemandeCoordonnees(donnees.demandeCoordonneesEnAttente!.id)} disabled={coordonneesActionEnCours}>
                  Accepter
                </Button>
                <Button variante="secondaire" onClick={() => setRefusCoordonneesOuvert(true)} disabled={coordonneesActionEnCours}>
                  Refuser
                </Button>
              </div>
            )}
            {peutEcrire && refusCoordonneesOuvert && (
              <div className="flex gap-2 items-end flex-wrap">
                <input
                  value={motifRefusCoordonnees}
                  onChange={(e) => setMotifRefusCoordonnees(e.target.value)}
                  placeholder="Motif du refus (obligatoire)"
                  className="flex-1 min-w-[200px] text-sm px-2.5 py-1.5 rounded-lg border border-[var(--color-border)]"
                />
                <Button
                  variante="danger"
                  onClick={() => refuserDemandeCoordonnees(donnees.demandeCoordonneesEnAttente!.id)}
                  disabled={!motifRefusCoordonnees.trim() || coordonneesActionEnCours}
                >
                  Confirmer le refus
                </Button>
                <Button variante="secondaire" onClick={() => setRefusCoordonneesOuvert(false)}>
                  Annuler
                </Button>
              </div>
            )}
          </div>
        )}
        {!editionCoordonnees ? (
          <dl className="grid grid-cols-[160px_1fr] gap-y-2.5 gap-x-4 text-sm">
            <dt className="text-[var(--color-text-muted)]">Téléphone(s)</dt>
            <dd className="font-semibold m-0">
              {[donnees.telephone, donnees.telephone2, donnees.telephone3, donnees.telephone4].filter(Boolean).join(" · ") || "—"}
            </dd>
            <dt className="text-[var(--color-text-muted)]">E-mail</dt>
            <dd className="font-semibold m-0">{donnees.email ?? "—"}</dd>
            <dt className="text-[var(--color-text-muted)]">Canal préféré</dt>
            <dd className="font-semibold m-0">{donnees.canalPrefere ?? "—"}</dd>
            <dt className="text-[var(--color-text-muted)]">Consentement annonces</dt>
            <dd className="font-semibold m-0">{donnees.consentementAnnonces ? "Oui" : "Non"}</dd>
            <dt className="text-[var(--color-text-muted)]">Remarque</dt>
            <dd className="font-semibold m-0">{donnees.remarque ?? "—"}</dd>
          </dl>
        ) : (
          <div className="flex flex-col gap-3 max-w-md">
            <Input
              label="Téléphone"
              value={brouillon.telephone ?? ""}
              onChange={(e) => setBrouillon((b) => ({ ...b, telephone: e.target.value }))}
            />
            <Input
              label="Téléphone 2 (facultatif)"
              value={brouillon.telephone2 ?? ""}
              onChange={(e) => setBrouillon((b) => ({ ...b, telephone2: e.target.value }))}
            />
            <Input
              label="Téléphone 3 (facultatif)"
              value={brouillon.telephone3 ?? ""}
              onChange={(e) => setBrouillon((b) => ({ ...b, telephone3: e.target.value }))}
            />
            <Input
              label="Téléphone 4 (facultatif)"
              value={brouillon.telephone4 ?? ""}
              onChange={(e) => setBrouillon((b) => ({ ...b, telephone4: e.target.value }))}
            />
            <Input label="E-mail" value={brouillon.email ?? ""} onChange={(e) => setBrouillon((b) => ({ ...b, email: e.target.value }))} />
            <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={brouillon.consentementAnnonces ?? false}
                onChange={(e) => setBrouillon((b) => ({ ...b, consentementAnnonces: e.target.checked }))}
                className="w-4 h-4"
              />
              Accepte de recevoir les annonces par e-mail
            </label>
            <Input
              label="Remarque"
              value={brouillon.remarque ?? ""}
              onChange={(e) => setBrouillon((b) => ({ ...b, remarque: e.target.value }))}
            />
            <div className="flex gap-2">
              <Button variante="secondaire" onClick={() => setEditionCoordonnees(false)}>
                Annuler
              </Button>
              <Button onClick={enregistrerCoordonnees}>Enregistrer</Button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
        <div className="flex justify-between items-center gap-3 flex-wrap mb-3">
          <h2 className="text-base font-extrabold m-0">Historique des paiements</h2>
          {peutExporter && donnees.paiements.length > 0 && (
            <div className="flex gap-2">
              <Button variante="secondaire" onClick={() => exporterPaiements("csv")} disabled={exportEnCours}>
                ⬇ CSV
              </Button>
              <Button variante="secondaire" onClick={() => exporterPaiements("excel")} disabled={exportEnCours}>
                ⬇ Excel
              </Button>
            </div>
          )}
        </div>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Mois concerné</th>
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Date réelle</th>
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Type</th>
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Montant</th>
              <th className="py-1.5 pr-3 border-b border-[var(--color-border)]">Statut</th>
              <th className="py-1.5 border-b border-[var(--color-border)]"></th>
            </tr>
          </thead>
          <tbody>
            {donnees.paiements.slice(0, 24).map((p) => (
              <tr key={p.id}>
                <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-mono">{dateMoisConcerne(p.type, p.moisConcerne)}</td>
                <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-mono">{dateComplete(p.datePaiement)}</td>
                <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{p.type}</td>
                <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-semibold">{euros(p.montant)}</td>
                <td className="py-1.5 pr-3 border-b border-[var(--color-border)]">{p.statut}</td>
                <td className="py-1.5 border-b border-[var(--color-border)] text-right">
                  <a href={`/api/recus/paiement/${p.id}/pdf`} className="text-xs font-bold text-[var(--color-primary)] no-underline">
                    {p.statut === "annule" ? "Avoir" : "Reçu"}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {donnees.paiements.length > 24 && (
          <p className="text-xs text-[var(--color-text-muted)] mt-2">{donnees.paiements.length - 24} paiement(s) supplémentaire(s) non affiché(s).</p>
        )}
      </div>
    </div>
  );
}
