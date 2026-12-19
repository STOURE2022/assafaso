import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { NotificationBellAdherent } from "../components/NotificationBellAdherent";
import { useNotificationsMembre } from "../hooks/useNotificationsMembre";
import { api, ApiError } from "../lib/api";
import { urlLogo, useLogoSite } from "../hooks/useLogoSite";

interface DemandePersonne {
  id: number;
  nom: string;
  prenom: string;
  statut: "EnAttente" | "Validee" | "Refusee";
  motifRefus: string | null;
  creeLe: string;
}

interface DemandeCoordonnees {
  id: number;
  telephone: string | null;
  telephone2: string | null;
  telephone3: string | null;
  telephone4: string | null;
  email: string | null;
  statut: "EnAttente" | "Validee" | "Refusee";
  motifRefus: string | null;
  creeLe: string;
}

interface PaiementAdherent {
  id: number;
  type: string;
  moisConcerne: string | null;
  montant: number;
  mode: string;
  statut: string;
  recuId: number | null;
}

interface RecuAnnuelAdherent {
  id: number;
  numero: string;
  annee: number;
  montant: number;
  genereLe: string;
}

interface DemandeDocumentAdherent {
  id: number;
  libelle: string;
  note: string | null;
  statut: "EnAttente" | "Recu" | "Validee" | "Refusee";
  documentNomOriginal: string | null;
  motifRefus: string | null;
  demandeLe: string;
  recuLe: string | null;
}

interface DonneesAdherent {
  compte: {
    numero: number;
    nomPayeur: string;
    prenomsPayeur: string;
    formule: "Famille" | "Individuel";
    statut: string;
    debutCotisation: string;
    finCotisation: string | null;
    telephone: string | null;
    telephone2: string | null;
    telephone3: string | null;
    telephone4: string | null;
    email: string | null;
  };
  coordonneesPaiement: {
    iban: string | null;
    bic: string | null;
    titulaireCompte: string | null;
    numeroWero: string | null;
  };
  detail: {
    moisRef: string;
    tarif: number;
    du: number;
    paye: number;
    resteTotal: number;
    statutLabel: string;
    niveau: number;
  };
  personnes: Array<{ nom: string; prenom: string; role: string }>;
  paiements: PaiementAdherent[];
  recusAnnuels: RecuAnnuelAdherent[];
  demandesDocuments: DemandeDocumentAdherent[];
  assembleesAVenir: Array<{ id: number; titre: string; date: string; lieu: string | null }>;
  demandesPersonnes: DemandePersonne[];
  demandesCoordonnees: DemandeCoordonnees[];
}

function badgeDemande(statut: DemandePersonne["statut"]): { libelle: string; statut: "succes" | "attention" | "danger" } {
  if (statut === "Validee") return { libelle: "Validée", statut: "succes" };
  if (statut === "Refusee") return { libelle: "Refusée", statut: "danger" };
  return { libelle: "En attente de validation", statut: "attention" };
}

function badgePaiement(statut: string): { libelle: string; statut: "succes" | "attention" | "danger" | "neutre" } | null {
  if (statut === "en_attente_validation") return { libelle: "En attente de vérification", statut: "attention" };
  if (statut === "refuse") return { libelle: "Refusé", statut: "danger" };
  if (statut === "annule") return { libelle: "Annulé", statut: "neutre" };
  return null; // "valide" : pas de badge, c'est l'état normal
}

const MOIS_LIBELLES = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];
const TAILLE_PAGE_PAIEMENTS = 6;
const LIBELLES_MODE: Record<string, string> = { Especes: "Espèces", Virement: "Virement", Wero: "Wero", Cheque: "Chèque", Carte: "Carte", Autre: "Autre" };
const LIBELLES_TYPE: Record<string, string> = { Cotisation: "Cotisation", Adhesion: "Frais d'adhésion", Autre: "Autre" };

function euros(centimes: number): string {
  return (centimes / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function construireGrille(donnees: DonneesAdherent, annee: number) {
  return MOIS_LIBELLES.map((libelle, i) => {
    const mois = `${annee}-${String(i + 1).padStart(2, "0")}-01`;
    const paiement = donnees.paiements.find((p) => p.type === "Cotisation" && p.moisConcerne === mois && p.statut === "valide");
    const declare = donnees.paiements.find(
      (p) => p.type === "Cotisation" && p.moisConcerne === mois && p.statut === "en_attente_validation"
    );
    const dansPeriode = mois >= donnees.compte.debutCotisation && (!donnees.compte.finCotisation || mois <= donnees.compte.finCotisation);
    const atteint = mois <= donnees.detail.moisRef;

    if (paiement) return { libelle, montant: euros(paiement.montant), bg: "var(--color-success-bg)", fg: "var(--color-success)" };
    if (declare) return { libelle, montant: "En attente", bg: "var(--color-warning-bg)", fg: "var(--color-warning)" };
    if (dansPeriode && atteint) return { libelle, montant: euros(donnees.detail.tarif), bg: "var(--color-danger-bg)", fg: "var(--color-danger)" };
    return { libelle, montant: "·", bg: "var(--color-surface-2)", fg: "var(--color-text-muted)" };
  });
}

export function TableauDeBordAdherent({ onDeconnexion }: { onDeconnexion: () => void }) {
  const logoCheminR2 = useLogoSite();
  const { nonLues: messagesNonLus } = useNotificationsMembre(true);
  const [donnees, setDonnees] = useState<DonneesAdherent | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [annee, setAnnee] = useState(new Date().getFullYear());
  const [confirmation, setConfirmation] = useState<{ message: string; action: () => void } | null>(null);

  function demanderConfirmation(message: string, action: () => void) {
    setConfirmation({ message, action });
  }

  const [filtreMoisPaiements, setFiltreMoisPaiements] = useState("");
  const [pagePaiements, setPagePaiements] = useState(1);

  const [envoiDocumentId, setEnvoiDocumentId] = useState<number | null>(null);
  const [erreurDocument, setErreurDocument] = useState<string | null>(null);

  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [nomMembre, setNomMembre] = useState("");
  const [prenomMembre, setPrenomMembre] = useState("");
  const [dateNaissanceMembre, setDateNaissanceMembre] = useState("");
  const [paysMembre, setPaysMembre] = useState("");
  const [lienParenteMembre, setLienParenteMembre] = useState("");
  const [fichierMembre, setFichierMembre] = useState<File | null>(null);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [erreurFormulaire, setErreurFormulaire] = useState<string | null>(null);

  const [moisDepart, setMoisDepart] = useState<string | null>(null);
  const [nbMoisDeclares, setNbMoisDeclares] = useState(1);
  const [tarifPropose, setTarifPropose] = useState(0);
  const [modeDeclare, setModeDeclare] = useState<"Virement" | "Wero">("Virement");
  const [telephoneDeclare, setTelephoneDeclare] = useState("");
  const [referenceDeclare, setReferenceDeclare] = useState("");
  const [declarationEnvoyee, setDeclarationEnvoyee] = useState(false);
  const [declarationEnCours, setDeclarationEnCours] = useState(false);
  const [erreurDeclaration, setErreurDeclaration] = useState<string | null>(null);
  const [copie, setCopie] = useState<string | null>(null);

  const [editionCoordonneesOuverte, setEditionCoordonneesOuverte] = useState(false);
  const [telephoneCoordonnees, setTelephoneCoordonnees] = useState("");
  const [telephone2Coordonnees, setTelephone2Coordonnees] = useState("");
  const [telephone3Coordonnees, setTelephone3Coordonnees] = useState("");
  const [telephone4Coordonnees, setTelephone4Coordonnees] = useState("");
  const [emailCoordonnees, setEmailCoordonnees] = useState("");
  const [envoiCoordonneesEnCours, setEnvoiCoordonneesEnCours] = useState(false);
  const [erreurCoordonnees, setErreurCoordonnees] = useState<string | null>(null);

  async function envoyerDemandeCoordonnees() {
    if (![telephoneCoordonnees, telephone2Coordonnees, telephone3Coordonnees, telephone4Coordonnees].some((t) => t.trim()) && !emailCoordonnees.trim()) {
      return;
    }
    setEnvoiCoordonneesEnCours(true);
    setErreurCoordonnees(null);
    try {
      await api("/membre/coordonnees/demander", {
        method: "POST",
        body: JSON.stringify({
          telephone: telephoneCoordonnees.trim() || undefined,
          telephone2: telephone2Coordonnees.trim() || undefined,
          telephone3: telephone3Coordonnees.trim() || undefined,
          telephone4: telephone4Coordonnees.trim() || undefined,
          email: emailCoordonnees.trim() || undefined,
        }),
      });
      setEditionCoordonneesOuverte(false);
      setTelephoneCoordonnees("");
      setTelephone2Coordonnees("");
      setTelephone3Coordonnees("");
      setTelephone4Coordonnees("");
      setEmailCoordonnees("");
      await charger();
    } catch (e) {
      setErreurCoordonnees(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setEnvoiCoordonneesEnCours(false);
    }
  }

  // Mois couverts par la déclaration : du mois de départ, sur N mois — permet
  // de régler un simple mois en retard comme une année entière ou plusieurs
  // années d'avance (jusqu'à 36 mois, garde-fou côté serveur).
  const moisChoisis = useMemo(() => {
    if (!moisDepart) return [];
    const [y, m] = moisDepart.split("-").map(Number);
    return Array.from({ length: nbMoisDeclares }, (_, i) => {
      const idx = y! * 12 + (m! - 1) + i;
      return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
    });
  }, [moisDepart, nbMoisDeclares]);

  async function chargerProposition() {
    try {
      const p = await api<{ moisDepart: string; tarif: number }>("/membre/paiements/prochain-mois");
      setMoisDepart(p.moisDepart.slice(0, 7));
      setTarifPropose(p.tarif);
      setNbMoisDeclares(1);
    } catch {
      // Silencieux : la carte "Déclarer un paiement" affichera juste une erreur à l'envoi si besoin.
    }
  }

  async function copier(texte: string, cle: string) {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(cle);
      setTimeout(() => setCopie(null), 2000);
    } catch {
      // Presse-papiers indisponible (contexte non sécurisé, permission refusée) : non bloquant.
    }
  }

  async function envoyerDeclaration() {
    if (moisChoisis.length === 0) return;
    setDeclarationEnCours(true);
    setErreurDeclaration(null);
    try {
      await api("/membre/paiements/declarer", {
        method: "POST",
        body: JSON.stringify({
          mois: moisChoisis,
          mode: modeDeclare,
          telephone: telephoneDeclare.trim() || undefined,
          reference: referenceDeclare.trim() || undefined,
        }),
      });
      setDeclarationEnvoyee(true);
      await charger();
    } catch (e) {
      setErreurDeclaration(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setDeclarationEnCours(false);
    }
  }

  function nouvelleDeclaration() {
    setDeclarationEnvoyee(false);
    setReferenceDeclare("");
    chargerProposition();
  }

  async function charger() {
    try {
      const d = await api<DonneesAdherent>("/membre/tableau-de-bord");
      setDonnees(d);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : "Erreur de chargement.");
    }
  }

  async function envoyerDocumentDemande(id: number, fichier: File) {
    setEnvoiDocumentId(id);
    setErreurDocument(null);
    try {
      const corps = new FormData();
      corps.set("fichier", fichier);
      const reponse = await fetch(`/api/membre/demandes-documents/${id}/envoyer`, { method: "POST", credentials: "include", body: corps });
      const retour = await reponse.json().catch(() => ({}));
      if (!reponse.ok) throw new ApiError(reponse.status, typeof retour.erreur === "string" ? retour.erreur : "Erreur d'envoi du document.");
      await charger();
    } catch (e) {
      setErreurDocument(e instanceof ApiError ? e.message : "Erreur d'envoi du document.");
    } finally {
      setEnvoiDocumentId(null);
    }
  }

  useEffect(() => {
    charger();
    chargerProposition();
  }, []);

  useEffect(() => {
    if (donnees && !telephoneDeclare) setTelephoneDeclare(donnees.compte.telephone ?? "");
  }, [donnees]);

  function annulerFormulaire() {
    setFormulaireOuvert(false);
    setNomMembre("");
    setPrenomMembre("");
    setDateNaissanceMembre("");
    setPaysMembre("");
    setLienParenteMembre("");
    setFichierMembre(null);
    setErreurFormulaire(null);
  }

  async function envoyerDemande() {
    if (!nomMembre.trim() || !prenomMembre.trim() || !lienParenteMembre) return;
    setEnvoiEnCours(true);
    setErreurFormulaire(null);
    try {
      const corps = new FormData();
      corps.set("nom", nomMembre.trim());
      corps.set("prenom", prenomMembre.trim());
      corps.set("lienParente", lienParenteMembre);
      if (dateNaissanceMembre) corps.set("dateNaissance", dateNaissanceMembre);
      if (paysMembre.trim()) corps.set("pays", paysMembre.trim());
      if (fichierMembre) corps.set("document", fichierMembre);

      const reponse = await fetch("/api/membre/demandes-personnes", { method: "POST", credentials: "include", body: corps });
      const retour = await reponse.json().catch(() => ({}));
      if (!reponse.ok) {
        throw new ApiError(reponse.status, typeof retour.erreur === "string" ? retour.erreur : "Une erreur est survenue.");
      }

      annulerFormulaire();
      await charger();
    } catch (e) {
      setErreurFormulaire(e instanceof ApiError ? e.message : "Une erreur est survenue.");
    } finally {
      setEnvoiEnCours(false);
    }
  }

  const grille = useMemo(() => (donnees ? construireGrille(donnees, annee) : []), [donnees, annee]);

  const paiementsFiltres = useMemo(
    () => (donnees ? donnees.paiements.filter((p) => !filtreMoisPaiements || p.moisConcerne?.slice(0, 7) === filtreMoisPaiements) : []),
    [donnees, filtreMoisPaiements]
  );
  const totalPagesPaiements = Math.max(1, Math.ceil(paiementsFiltres.length / TAILLE_PAGE_PAIEMENTS));
  const pagePaiementsBornee = Math.min(pagePaiements, totalPagesPaiements);
  const paiementsPage = paiementsFiltres.slice(
    (pagePaiementsBornee - 1) * TAILLE_PAGE_PAIEMENTS,
    pagePaiementsBornee * TAILLE_PAGE_PAIEMENTS
  );

  async function deconnexion() {
    await onDeconnexion();
  }

  if (erreur) return <div className="p-6 text-sm text-[var(--color-danger)]">{erreur}</div>;
  if (!donnees) return <div className="p-6 text-sm text-[var(--color-text-muted)]">Chargement…</div>;

  const { compte, detail } = donnees;
  const estClos = compte.statut !== "Actif";

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: "color-mix(in oklab, var(--color-primary) 10%, var(--color-bg) 90%)" }}
    >
      <header
        className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 flex-wrap shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
        style={{ background: "linear-gradient(135deg, #0B4F40, #12705A)" }}
      >
        <div className="flex items-center gap-3">
          {logoCheminR2 ? (
            <img src={urlLogo(logoCheminR2)} alt="ASOFASO" className="w-9 h-9 rounded-lg object-cover flex-none" />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-white text-[#0B4F40] flex items-center justify-center font-extrabold text-sm flex-none">A</div>
          )}
          <div className="flex flex-col leading-tight">
            <span className="font-extrabold text-white text-[15px] tracking-wide">ASOFASO</span>
            <span className="text-[11px] text-white/70 font-bold uppercase tracking-wider">Adhérent</span>
          </div>
        </div>
        {/* `ml-auto` : si la largeur manque et que ce bloc passe seul à la ligne
            (flex-wrap), il reste collé à droite au lieu de laisser un vide à sa
            droite sur toute la largeur de l'en-tête. */}
        <div className="flex items-center gap-3 ml-auto">
          <NotificationBellAdherent />
          <button
            onClick={deconnexion}
            className="flex items-center gap-1.5 text-sm font-semibold bg-white/10 hover:bg-white/15 border border-white/20 rounded-lg px-3 py-1.5 cursor-pointer text-white transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
            Déconnecter
          </button>
        </div>
      </header>

      <main className="flex-1 p-6 md:p-8 flex flex-col gap-5 max-w-3xl w-full mx-auto">
        {donnees.assembleesAVenir.length > 0 && (
          <div
            className="assofaso-carte-animee relative overflow-hidden rounded-2xl p-5 flex flex-col gap-4 text-white shadow-lg transition-transform duration-300 hover:-translate-y-0.5 hover:shadow-xl"
            style={{ background: "linear-gradient(135deg, #0B4F40, #12705A)" }}
          >
            <div className="assofaso-blob-derive-1 absolute -top-12 -right-12 w-44 h-44 rounded-full bg-white/10 pointer-events-none" aria-hidden="true" />
            <div className="assofaso-blob-derive-2 absolute -bottom-16 -left-10 w-36 h-36 rounded-full bg-white/5 pointer-events-none" aria-hidden="true" />
            <div className="relative flex items-center gap-3">
              <div className="assofaso-icone-respire w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center flex-none">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2"></rect>
                  <line x1="16" y1="2" x2="16" y2="6"></line>
                  <line x1="8" y1="2" x2="8" y2="6"></line>
                  <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/70">À ne pas manquer</div>
                <h2 className="text-base font-extrabold m-0">
                  {donnees.assembleesAVenir.length > 1 ? "Prochaines assemblées" : "Prochaine assemblée"}
                </h2>
              </div>
            </div>
            <div className="relative flex flex-col gap-2">
              {donnees.assembleesAVenir.map((a) => (
                <div
                  key={a.id}
                  className="bg-white/10 hover:bg-white/15 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 transition-colors duration-200"
                >
                  <span className="font-bold">{a.titre}</span>
                  <span className="text-sm text-white/85 font-medium">
                    {new Date(a.date).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}
                    {a.lieu ? ` · ${a.lieu}` : ""}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-between items-start gap-4 flex-wrap">
          <div>
            <div className="font-mono text-[13px] text-[var(--color-text-muted)]">N° {compte.numero}</div>
            <h1 className="m-0 mt-1 text-2xl font-extrabold">
              {compte.nomPayeur} {compte.prenomsPayeur}
            </h1>
            <div className="text-[13px] text-[var(--color-text-muted)] mt-1">Formule {compte.formule}</div>
          </div>
          <Badge statut={estClos ? "neutre" : detail.niveau === 0 ? "succes" : detail.niveau <= 2 ? "attention" : "danger"}>
            {estClos ? `Compte clos (${compte.statut})` : detail.statutLabel}
          </Badge>
        </div>

        <div className="grid grid-cols-3 gap-3.5">
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4.5">
            <div className="text-xs font-semibold text-[var(--color-text-muted)]">Dû</div>
            <div className="text-xl font-extrabold mt-1">{euros(detail.du)}</div>
          </div>
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4.5">
            <div className="text-xs font-semibold text-[var(--color-text-muted)]">Payé</div>
            <div className="text-xl font-extrabold mt-1">{euros(detail.paye)}</div>
          </div>
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4.5">
            <div className="text-xs font-semibold text-[var(--color-text-muted)]">Reste</div>
            <div className="text-xl font-extrabold mt-1" style={{ color: detail.resteTotal > 0 ? "var(--color-danger)" : undefined }}>
              {euros(detail.resteTotal)}
            </div>
          </div>
        </div>

        {!estClos && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-3">
              <h2 className="text-base font-extrabold m-0">Comment payer</h2>
              <div className="flex flex-col gap-1">
                <div className="text-xs font-semibold text-[var(--color-text-muted)]">Virement bancaire</div>
                <div className="text-sm">IBAN : {donnees.coordonneesPaiement.iban ?? "—"}</div>
                <div className="text-xs text-[var(--color-text-muted)]">Motif : Cotisation {compte.numero} + votre nom</div>
                {donnees.coordonneesPaiement.iban && (
                  <button
                    onClick={() => copier(donnees.coordonneesPaiement.iban!, "iban")}
                    className="self-start mt-1 text-xs font-bold text-[var(--color-primary)] border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 bg-transparent cursor-pointer"
                  >
                    {copie === "iban" ? "Copié ✓" : "Copier l'IBAN"}
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-1 pt-2 border-t border-[var(--color-border)]">
                <div className="text-xs font-semibold text-[var(--color-text-muted)]">Wero</div>
                <div className="text-sm">Numéro : {donnees.coordonneesPaiement.numeroWero ?? "—"}</div>
                <div className="text-xs text-[var(--color-text-muted)]">Message : votre n° de compte {compte.numero}</div>
                {donnees.coordonneesPaiement.numeroWero && (
                  <button
                    onClick={() => copier(donnees.coordonneesPaiement.numeroWero!, "wero")}
                    className="self-start mt-1 text-xs font-bold text-[var(--color-primary)] border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 bg-transparent cursor-pointer"
                  >
                    {copie === "wero" ? "Copié ✓" : "Copier le numéro"}
                  </button>
                )}
              </div>
              <p className="m-0 text-xs text-[var(--color-text-muted)]">
                Une fois le paiement effectué, déclarez-le ci-contre : le trésorier le vérifiera puis le validera.
              </p>
            </div>

            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5 flex flex-col gap-4">
              <h2 className="text-base font-extrabold m-0">Déclarer un paiement</h2>
              {declarationEnvoyee ? (
                <div role="status" className="flex flex-col items-center gap-2 py-4 text-center">
                  <div className="w-12 h-12 rounded-full bg-[var(--color-success-bg)] text-[var(--color-success)] flex items-center justify-center text-xl">✓</div>
                  <div className="font-bold">Déclaration envoyée</div>
                  <p className="m-0 text-xs text-[var(--color-text-muted)]">
                    Le trésorier va la vérifier. Vous la verrez passer en « Validé » dans votre historique.
                  </p>
                  <button
                    onClick={nouvelleDeclaration}
                    className="mt-1 text-xs font-bold border border-[var(--color-border)] rounded-lg px-3 py-1.5 bg-transparent cursor-pointer"
                  >
                    Faire une autre déclaration
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <div className="text-xs font-semibold mb-1.5">Nombre de mois à régler</div>
                    <div className="flex items-center gap-2.5 border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 w-fit">
                      <button
                        type="button"
                        onClick={() => setNbMoisDeclares((n) => Math.max(1, n - 1))}
                        className="w-7 h-7 rounded bg-[var(--color-surface-2)] font-bold border-none cursor-pointer"
                      >
                        −
                      </button>
                      <span className="min-w-[24px] text-center font-bold">{nbMoisDeclares}</span>
                      <button
                        type="button"
                        onClick={() => setNbMoisDeclares((n) => Math.min(36, n + 1))}
                        className="w-7 h-7 rounded bg-[var(--color-surface-2)] font-bold border-none cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {[
                        { libelle: "1 mois", n: 1 },
                        { libelle: "1 an", n: 12 },
                        { libelle: "2 ans", n: 24 },
                        { libelle: "3 ans", n: 36 },
                      ].map((raccourci) => (
                        <button
                          key={raccourci.n}
                          type="button"
                          onClick={() => setNbMoisDeclares(raccourci.n)}
                          className="rounded-full border px-2.5 py-1 text-xs font-bold cursor-pointer"
                          style={
                            nbMoisDeclares === raccourci.n
                              ? { background: "var(--color-primary)", borderColor: "var(--color-primary)", color: "#fff" }
                              : { background: "transparent", borderColor: "var(--color-border)" }
                          }
                        >
                          {raccourci.libelle}
                        </button>
                      ))}
                    </div>
                    {moisChoisis.length > 0 && (
                      <p className="m-0 mt-2 text-xs text-[var(--color-text-muted)]">
                        {moisChoisis.length === 1
                          ? `${MOIS_LIBELLES[Number(moisChoisis[0]!.split("-")[1]) - 1]} ${moisChoisis[0]!.split("-")[0]}`
                          : `De ${MOIS_LIBELLES[Number(moisChoisis[0]!.split("-")[1]) - 1]} ${moisChoisis[0]!.split("-")[0]} à ${MOIS_LIBELLES[Number(moisChoisis.at(-1)!.split("-")[1]) - 1]} ${moisChoisis.at(-1)!.split("-")[0]}`}
                      </p>
                    )}
                  </div>
                  <div className="flex justify-between items-baseline px-3.5 py-2.5 rounded-xl bg-[var(--color-surface-2)]">
                    <span className="text-xs font-semibold text-[var(--color-text-muted)]">Montant déclaré</span>
                    <span className="text-xl font-extrabold">{euros(tarifPropose * moisChoisis.length)}</span>
                  </div>
                  <div>
                    <div className="text-xs font-semibold mb-1.5">Moyen de paiement</div>
                    <div className="flex gap-1 p-1 rounded-xl bg-[var(--color-surface-2)]">
                      {(["Virement", "Wero"] as const).map((m) => (
                        <button
                          key={m}
                          onClick={() => setModeDeclare(m)}
                          className="flex-1 rounded-lg py-2 text-xs font-bold cursor-pointer border-none"
                          style={modeDeclare === m ? { background: "#fff", color: "var(--color-primary)" } : { background: "transparent", color: "var(--color-text-muted)" }}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex flex-col gap-1 text-xs font-semibold">
                    Téléphone
                    <input
                      type="tel"
                      value={telephoneDeclare}
                      onChange={(e) => setTelephoneDeclare(e.target.value)}
                      placeholder="ex. 06 12 34 56 78"
                      className="text-sm px-2.5 py-2 rounded-lg border border-[var(--color-border)] font-normal"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold">
                    Référence du virement (facultatif)
                    <input
                      value={referenceDeclare}
                      onChange={(e) => setReferenceDeclare(e.target.value)}
                      className="text-sm px-2.5 py-2 rounded-lg border border-[var(--color-border)] font-normal"
                    />
                  </label>
                  {erreurDeclaration && <div className="text-xs text-[var(--color-danger)]">{erreurDeclaration}</div>}
                  <button
                    onClick={() =>
                      demanderConfirmation("Confirmez-vous l'envoi de cette déclaration de paiement au trésorier ?", envoyerDeclaration)
                    }
                    disabled={moisChoisis.length === 0 || declarationEnCours}
                    className="w-full py-3 rounded-xl border-none bg-[var(--color-primary)] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
                  >
                    {declarationEnCours ? "Envoi…" : "Envoyer au trésorier"}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
          <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
            <h2 className="text-base font-extrabold m-0">Grille annuelle</h2>
            <select
              value={annee}
              onChange={(e) => setAnnee(Number(e.target.value))}
              className="text-sm border border-[var(--color-border)] rounded-lg px-2 py-1.5"
            >
              {[annee - 1, annee, annee + 1].map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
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
          <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
            <h2 className="text-base font-extrabold m-0">Paiements récents</h2>
            <label className="flex items-center gap-1.5 text-xs font-semibold">
              Mois
              <input
                type="month"
                value={filtreMoisPaiements}
                onChange={(e) => {
                  setFiltreMoisPaiements(e.target.value);
                  setPagePaiements(1);
                }}
                className="text-sm border border-[var(--color-border)] rounded-lg px-2 py-1.5"
              />
              {filtreMoisPaiements && (
                <button
                  onClick={() => {
                    setFiltreMoisPaiements("");
                    setPagePaiements(1);
                  }}
                  className="text-xs font-bold text-[var(--color-primary)] bg-transparent border-none cursor-pointer"
                >
                  ✕
                </button>
              )}
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="text-left text-[11px] font-bold text-[var(--color-text-muted)] uppercase tracking-wide">
                  <th className="py-1.5 pr-3 border-b border-[var(--color-border)] whitespace-nowrap">Mois</th>
                  <th className="py-1.5 pr-3 border-b border-[var(--color-border)] whitespace-nowrap">Type</th>
                  <th className="py-1.5 pr-3 border-b border-[var(--color-border)] whitespace-nowrap">Montant</th>
                  <th className="py-1.5 pr-3 border-b border-[var(--color-border)] whitespace-nowrap">Mode</th>
                  <th className="py-1.5 pr-3 border-b border-[var(--color-border)] whitespace-nowrap">Statut</th>
                  <th className="py-1.5 border-b border-[var(--color-border)]"></th>
                </tr>
              </thead>
              <tbody>
                {paiementsPage.map((p) => {
                  const badge = badgePaiement(p.statut);
                  return (
                    <tr key={p.id}>
                      <td className="py-1.5 pr-3 border-b border-[var(--color-border)] whitespace-nowrap">{p.moisConcerne?.slice(0, 7) ?? "—"}</td>
                      <td className="py-1.5 pr-3 border-b border-[var(--color-border)] whitespace-nowrap">{LIBELLES_TYPE[p.type] ?? p.type}</td>
                      <td className="py-1.5 pr-3 border-b border-[var(--color-border)] font-semibold whitespace-nowrap">{euros(p.montant)}</td>
                      <td className="py-1.5 pr-3 border-b border-[var(--color-border)] whitespace-nowrap">{LIBELLES_MODE[p.mode] ?? p.mode}</td>
                      <td className="py-1.5 pr-3 border-b border-[var(--color-border)] whitespace-nowrap">{badge && <Badge statut={badge.statut}>{badge.libelle}</Badge>}</td>
                      <td className="py-1.5 border-b border-[var(--color-border)] text-right whitespace-nowrap">
                        {p.recuId && (
                          <a href={`/api/membre/recus/${p.recuId}/pdf`} className="text-xs font-bold text-[var(--color-primary)] no-underline">
                            ⭳ Reçu
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {donnees.paiements.length === 0 && <div className="text-sm text-[var(--color-text-muted)] text-center py-4">Aucun paiement enregistré.</div>}
          {donnees.paiements.length > 0 && paiementsFiltres.length === 0 && (
            <div className="text-sm text-[var(--color-text-muted)] text-center py-4">Aucun paiement pour ce mois.</div>
          )}
          {totalPagesPaiements > 1 && (
            <div className="flex justify-end items-center gap-2 mt-3">
              <button
                onClick={() => setPagePaiements((p) => Math.max(1, p - 1))}
                disabled={pagePaiementsBornee <= 1}
                className="w-7 h-7 rounded-lg border border-[var(--color-border)] bg-transparent cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ‹
              </button>
              <select
                value={pagePaiementsBornee}
                onChange={(e) => setPagePaiements(Number(e.target.value))}
                className="text-sm border border-[var(--color-border)] rounded-lg px-2 py-1.5"
              >
                {Array.from({ length: totalPagesPaiements }, (_, i) => i + 1).map((p) => (
                  <option key={p} value={p}>
                    {p}/{totalPagesPaiements}
                  </option>
                ))}
              </select>
              <button
                onClick={() => setPagePaiements((p) => Math.min(totalPagesPaiements, p + 1))}
                disabled={pagePaiementsBornee >= totalPagesPaiements}
                className="w-7 h-7 rounded-lg border border-[var(--color-border)] bg-transparent cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ›
              </button>
            </div>
          )}
        </div>

        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
          <h2 className="text-base font-extrabold m-0 mb-3">Reçus annuels</h2>
          {donnees.recusAnnuels.length === 0 ? (
            <div className="text-sm text-[var(--color-text-muted)] text-center py-4">Aucun reçu annuel pour le moment.</div>
          ) : (
            <div className="flex flex-col gap-2">
              {donnees.recusAnnuels.map((r) => (
                <div key={r.id} className="flex justify-between items-center gap-3 bg-[var(--color-surface-2)] rounded-lg px-3.5 py-2.5">
                  <div>
                    <div className="font-bold text-sm">Année {r.annee}</div>
                    <div className="text-xs text-[var(--color-text-muted)]">{euros(r.montant)} de cotisations versées</div>
                  </div>
                  <a href={`/api/membre/recus/${r.id}/pdf`} className="text-xs font-bold text-[var(--color-primary)] no-underline">
                    ⭳ Reçu annuel
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>

        <Link
          to="/espace-adherent/messages"
          className="flex items-center justify-between gap-3 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-4 no-underline text-inherit hover:bg-[var(--color-surface-2)] transition-colors"
        >
          <span className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-[var(--color-surface-2)] flex items-center justify-center text-base flex-none">🔔</span>
            <span>
              <span className="block font-extrabold text-sm">Messages</span>
              <span className="block text-xs text-[var(--color-text-muted)]">
                {messagesNonLus > 0 ? `${messagesNonLus} non lu${messagesNonLus > 1 ? "s" : ""}` : "Tout est lu"}
              </span>
            </span>
          </span>
          <span className="text-[var(--color-primary)] font-extrabold">→</span>
        </Link>

        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
          <div className="flex justify-between items-center mb-1 flex-wrap gap-2">
            <h2 className="text-base font-extrabold m-0">Demandes de l'administration</h2>
            {donnees.demandesDocuments.some((d) => d.statut === "EnAttente") && (
              <span className="bg-[var(--color-warning-bg)] text-[var(--color-warning)] text-xs font-extrabold rounded-full px-2.5 py-1">
                {donnees.demandesDocuments.filter((d) => d.statut === "EnAttente").length} en attente
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--color-text-muted)] mt-1 mb-3">Documents demandés par le secrétariat pour compléter votre dossier.</p>
          {erreurDocument && <div className="text-sm text-[var(--color-danger)] mb-2">{erreurDocument}</div>}
          {donnees.demandesDocuments.length === 0 ? (
            <div className="text-sm text-[var(--color-text-muted)] text-center py-4">Aucun document demandé pour le moment.</div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {donnees.demandesDocuments.map((d) => (
                <div key={d.id} className="flex flex-col gap-2 bg-[var(--color-surface-2)] rounded-xl p-3.5">
                  <div className="flex justify-between items-start gap-3">
                    <div>
                      <div className="font-bold text-sm">{d.libelle}</div>
                      {d.note && <div className="text-xs text-[var(--color-text-muted)] mt-0.5">{d.note}</div>}
                      <div className="text-xs text-[var(--color-text-muted)] mt-1">Demandé le {new Date(d.demandeLe).toLocaleDateString("fr-FR")}</div>
                      {d.statut === "Refusee" && d.motifRefus && (
                        <div className="text-xs text-[var(--color-danger)] mt-1">Motif du refus : {d.motifRefus}</div>
                      )}
                    </div>
                    <Badge
                      statut={d.statut === "Validee" ? "succes" : d.statut === "Refusee" ? "danger" : d.statut === "Recu" ? "attention" : "neutre"}
                    >
                      {d.statut === "Validee"
                        ? "Validé"
                        : d.statut === "Refusee"
                          ? "Refusé — renvoi attendu"
                          : d.statut === "Recu"
                            ? `Reçu le ${new Date(d.recuLe!).toLocaleDateString("fr-FR")}`
                            : "En attente d'envoi"}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    {(d.statut === "Recu" || d.statut === "Validee") && d.documentNomOriginal && (
                      <a
                        href={`/api/membre/demandes-documents/${d.id}/document`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-[var(--color-primary)] no-underline bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-2.5 py-1.5"
                      >
                        ✓ {d.documentNomOriginal}
                      </a>
                    )}
                    {d.statut !== "Validee" && (
                      <label className="text-xs font-bold text-[var(--color-primary)] cursor-pointer">
                        {envoiDocumentId === d.id ? "Envoi…" : d.statut === "Recu" ? "Remplacer" : "+ Choisir un fichier"}
                        <input
                          type="file"
                          className="hidden"
                          disabled={envoiDocumentId !== null}
                          onChange={(e) => {
                            const fichier = e.target.files?.[0];
                            if (fichier) {
                              demanderConfirmation(`Confirmez-vous l'envoi du fichier « ${fichier.name} » au secrétariat ?`, () =>
                                envoyerDocumentDemande(d.id, fichier)
                              );
                            }
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
            <div className="flex justify-between items-start gap-2 flex-wrap mb-3">
              <h2 className="text-base font-extrabold m-0">Personnes rattachées</h2>
              {compte.formule === "Famille" && !formulaireOuvert && (
                <button
                  onClick={() => setFormulaireOuvert(true)}
                  className="bg-[var(--color-primary)] text-white border-none rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
                >
                  + Proposer un membre de la famille
                </button>
              )}
            </div>
            <div className="flex flex-col gap-2.5">
              {donnees.personnes.map((p, i) => (
                <div key={i} className="flex justify-between text-sm">
                  <span className="font-semibold">
                    {p.nom} {p.prenom}
                  </span>
                  <span className="text-[var(--color-text-muted)]">{p.role}</span>
                </div>
              ))}
            </div>

            {formulaireOuvert && (
              <div className="mt-4 bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-2xl p-4 flex flex-col gap-3">
                <div className="text-[13px] font-bold">Nouveau membre de la famille</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    value={nomMembre}
                    onChange={(e) => setNomMembre(e.target.value)}
                    placeholder="Nom"
                    className="px-2.5 py-2 rounded-lg border border-[var(--color-border)] text-[13px]"
                  />
                  <input
                    value={prenomMembre}
                    onChange={(e) => setPrenomMembre(e.target.value)}
                    placeholder="Prénom"
                    className="px-2.5 py-2 rounded-lg border border-[var(--color-border)] text-[13px]"
                  />
                  <input
                    type="date"
                    value={dateNaissanceMembre}
                    onChange={(e) => setDateNaissanceMembre(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-[var(--color-border)] text-[13px]"
                  />
                  <input
                    value={paysMembre}
                    onChange={(e) => setPaysMembre(e.target.value)}
                    placeholder="Pays"
                    className="px-2.5 py-2 rounded-lg border border-[var(--color-border)] text-[13px]"
                  />
                  <select
                    value={lienParenteMembre}
                    onChange={(e) => setLienParenteMembre(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-[var(--color-border)] text-[13px] bg-white"
                  >
                    <option value="">Lien de parenté…</option>
                    <option value="Conjoint">Conjoint(e)</option>
                    <option value="Enfant">Enfant</option>
                    <option value="Parent">Parent</option>
                    <option value="Autre">Autre</option>
                  </select>
                </div>
                <div>
                  <label className="inline-block bg-white border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-xs font-bold text-[var(--color-primary)] cursor-pointer">
                    📎 Acte de naissance (facultatif)
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => setFichierMembre(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {fichierMembre && <span className="ml-2 text-xs text-[var(--color-text-muted)]">{fichierMembre.name}</span>}
                </div>
                <p className="m-0 text-xs text-[var(--color-text-muted)]">
                  Cette demande sera transmise au trésorier/secrétaire pour validation avant d'apparaître dans votre
                  dossier officiel.
                </p>
                {erreurFormulaire && <div className="text-xs text-[var(--color-danger)]">{erreurFormulaire}</div>}
                <div className="flex gap-2.5">
                  <button
                    onClick={() => demanderConfirmation("Confirmez-vous l'envoi de cette demande au secrétariat ?", envoyerDemande)}
                    disabled={!nomMembre.trim() || !prenomMembre.trim() || !lienParenteMembre || envoiEnCours}
                    className="bg-[var(--color-primary)] text-white border-none rounded-lg px-4 py-2 text-[13px] font-bold cursor-pointer disabled:opacity-60"
                  >
                    {envoiEnCours ? "Envoi…" : "Envoyer la demande"}
                  </button>
                  <button
                    onClick={annulerFormulaire}
                    className="bg-transparent border-none text-[var(--color-text-muted)] text-[13px] font-bold cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}

            {donnees.demandesPersonnes.length > 0 && (
              <div className="mt-4 pt-4 border-t border-[var(--color-border)] flex flex-col gap-2.5">
                <div className="text-[13px] font-bold">Mes demandes</div>
                {donnees.demandesPersonnes.map((d) => {
                  const badge = badgeDemande(d.statut);
                  return (
                    <div key={d.id} className="flex justify-between items-start gap-2 text-sm">
                      <div>
                        <div className="font-semibold">
                          {d.nom} {d.prenom}
                        </div>
                        <div className="text-xs text-[var(--color-text-muted)]">
                          Envoyée le {new Date(d.creeLe).toLocaleDateString("fr-FR")}
                        </div>
                        {d.statut === "Refusee" && d.motifRefus && (
                          <div className="text-xs text-[var(--color-danger)] mt-0.5">Motif : {d.motifRefus}</div>
                        )}
                      </div>
                      <Badge statut={badge.statut}>{badge.libelle}</Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
            <div className="flex justify-between items-start gap-2 flex-wrap mb-3">
              <h2 className="text-base font-extrabold m-0">Mes coordonnées</h2>
              {!editionCoordonneesOuverte && donnees.demandesCoordonnees[0]?.statut !== "EnAttente" && (
                <button
                  onClick={() => {
                    setTelephoneCoordonnees(compte.telephone ?? "");
                    setTelephone2Coordonnees(compte.telephone2 ?? "");
                    setTelephone3Coordonnees(compte.telephone3 ?? "");
                    setTelephone4Coordonnees(compte.telephone4 ?? "");
                    setEmailCoordonnees(compte.email ?? "");
                    setEditionCoordonneesOuverte(true);
                  }}
                  className="bg-transparent border-none text-xs font-bold text-[var(--color-primary)] cursor-pointer"
                >
                  Modifier
                </button>
              )}
            </div>
            <dl className="m-0 flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-[var(--color-text-muted)]">Téléphone(s)</dt>
                <dd className="m-0 font-semibold text-right">
                  {[compte.telephone, compte.telephone2, compte.telephone3, compte.telephone4].filter(Boolean).join(" · ") || "—"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-text-muted)]">E-mail</dt>
                <dd className="m-0 font-semibold">{compte.email ?? "—"}</dd>
              </div>
            </dl>

            {donnees.demandesCoordonnees[0]?.statut === "EnAttente" && (
              <div className="mt-3.5 p-3 rounded-xl bg-[var(--color-warning-bg)] text-[var(--color-warning)] text-xs flex flex-col gap-1">
                <span className="font-bold">Demande en attente de validation</span>
                {[
                  donnees.demandesCoordonnees[0].telephone,
                  donnees.demandesCoordonnees[0].telephone2,
                  donnees.demandesCoordonnees[0].telephone3,
                  donnees.demandesCoordonnees[0].telephone4,
                ]
                  .filter(Boolean)
                  .map((tel, i) => (
                    <span key={i}>{i === 0 ? "Téléphone proposé" : `Téléphone ${i + 1} proposé`} : {tel}</span>
                  ))}
                {donnees.demandesCoordonnees[0].email && <span>E-mail proposé : {donnees.demandesCoordonnees[0].email}</span>}
              </div>
            )}
            {donnees.demandesCoordonnees[0]?.statut === "Refusee" && !editionCoordonneesOuverte && (
              <div className="mt-3.5 p-3 rounded-xl bg-[var(--color-danger-bg)] text-[var(--color-danger)] text-xs">
                Votre dernière demande a été refusée{donnees.demandesCoordonnees[0].motifRefus ? ` : ${donnees.demandesCoordonnees[0].motifRefus}` : "."}
              </div>
            )}

            {editionCoordonneesOuverte ? (
              <div className="mt-3.5 pt-3.5 border-t border-[var(--color-border)] flex flex-col gap-2.5">
                <label className="flex flex-col gap-1 text-xs font-semibold">
                  Téléphone
                  <input
                    type="tel"
                    value={telephoneCoordonnees}
                    onChange={(e) => setTelephoneCoordonnees(e.target.value)}
                    placeholder="ex. 06 12 34 56 78"
                    className="text-sm px-2.5 py-2 rounded-lg border border-[var(--color-border)] font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold">
                  Téléphone 2 (facultatif)
                  <input
                    type="tel"
                    value={telephone2Coordonnees}
                    onChange={(e) => setTelephone2Coordonnees(e.target.value)}
                    className="text-sm px-2.5 py-2 rounded-lg border border-[var(--color-border)] font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold">
                  Téléphone 3 (facultatif)
                  <input
                    type="tel"
                    value={telephone3Coordonnees}
                    onChange={(e) => setTelephone3Coordonnees(e.target.value)}
                    className="text-sm px-2.5 py-2 rounded-lg border border-[var(--color-border)] font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold">
                  Téléphone 4 (facultatif)
                  <input
                    type="tel"
                    value={telephone4Coordonnees}
                    onChange={(e) => setTelephone4Coordonnees(e.target.value)}
                    className="text-sm px-2.5 py-2 rounded-lg border border-[var(--color-border)] font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold">
                  E-mail
                  <input
                    type="email"
                    value={emailCoordonnees}
                    onChange={(e) => setEmailCoordonnees(e.target.value)}
                    placeholder="ex. vous@exemple.com"
                    className="text-sm px-2.5 py-2 rounded-lg border border-[var(--color-border)] font-normal"
                  />
                </label>
                <p className="m-0 text-xs text-[var(--color-text-muted)]">
                  Cette demande sera transmise au trésorier pour validation avant d'être appliquée à votre compte.
                </p>
                {erreurCoordonnees && <div className="text-xs text-[var(--color-danger)]">{erreurCoordonnees}</div>}
                <div className="flex gap-2.5">
                  <button
                    onClick={() =>
                      demanderConfirmation(
                        "Confirmez-vous l'envoi de cette demande de modification de coordonnées au secrétariat ?",
                        envoyerDemandeCoordonnees
                      )
                    }
                    disabled={
                      (![telephoneCoordonnees, telephone2Coordonnees, telephone3Coordonnees, telephone4Coordonnees].some((t) => t.trim()) &&
                        !emailCoordonnees.trim()) ||
                      envoiCoordonneesEnCours
                    }
                    className="bg-[var(--color-primary)] text-white border-none rounded-lg px-4 py-2 text-[13px] font-bold cursor-pointer disabled:opacity-60"
                  >
                    {envoiCoordonneesEnCours ? "Envoi…" : "Envoyer la demande"}
                  </button>
                  <button
                    onClick={() => {
                      setEditionCoordonneesOuverte(false);
                      setErreurCoordonnees(null);
                    }}
                    className="bg-transparent border-none text-[var(--color-text-muted)] text-[13px] font-bold cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            ) : (
              donnees.demandesCoordonnees[0]?.statut !== "EnAttente" && (
                <p className="mt-3.5 mb-0 text-xs text-[var(--color-text-muted)]">
                  Une coordonnée a changé ? Cliquez sur "Modifier" : le trésorier validera avant que ça ne s'applique.
                </p>
              )
            )}
          </div>
        </div>
      </main>

      {confirmation && (
        <ConfirmDialog
          message={confirmation.message}
          onAnnuler={() => setConfirmation(null)}
          onConfirmer={() => {
            const { action } = confirmation;
            setConfirmation(null);
            action();
          }}
        />
      )}
    </div>
  );
}
