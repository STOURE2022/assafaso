import type { GroupeCompte, LigneAnnuelle, PersonneBrute } from "./lire";

export interface CompteFinal {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  formule: "Famille" | "Individuel";
  statut: "Actif" | "Abandon" | "Décédé" | "Exclu";
  debutCotisation: string;
  finCotisation: string | null;
  fraisAdhesionDus: number; // centimes
}

export interface PaiementFinal {
  compteNumero: number;
  type: "Cotisation" | "Adhesion";
  moisConcerne: string | null;
  montant: number; // centimes
  origine: "import";
}

export interface PersonneFinale {
  compteNumero: number;
  role: "Titulaire" | "Personne à charge";
  sexe: string | null;
  nom: string;
  prenom: string;
  dateEntree: string | null;
  dateNaissance: string | null;
  pays: string | null;
  dateDeces: string | null;
  obsequesRapatriement: string | null;
}

export interface Anomalie {
  compteNumero: number | null;
  type: string;
  message: string;
}

function moisISO(annee: number, mois: number): string {
  return `${annee}-${String(mois).padStart(2, "0")}-01`;
}

function dateVersMoisISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

function moisPrecedent(iso: string): string {
  const [y, m] = iso.split("-").map(Number) as [number, number];
  const idx = y * 12 + (m - 1) - 1;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}-01`;
}

function comparerMois(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function analyserDateFrancaise(texte: string): string | null {
  const m = texte.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (!m) return null;
  const jour = Number(m[1]);
  const mois = Number(m[2]);
  let annee = Number(m[3]);
  if (annee < 100) annee += 2000;
  if (mois < 1 || mois > 12 || jour < 1 || jour > 31) return null;
  return moisISO(annee, mois);
}

/**
 * Transforme les lignes annuelles d'un compte (COTISATION 2024-2027) en paiements,
 * en détectant le début de cotisation (notes "Adhésion le ...") et les fermetures
 * (ABANDON / EXCLU). Toute annotation non reconnue est signalée, jamais ignorée en silence.
 */
function transformerCompte(
  numero: number,
  lignes: LigneAnnuelle[],
  anomalies: Anomalie[]
): { paiements: PaiementFinal[]; debutNote: string | null; fermeture: { statut: "Abandon" | "Exclu"; mois: string } | null } {
  const lignesTriees = [...lignes].sort((a, b) => a.annee - b.annee);
  const paiements: PaiementFinal[] = [];
  let debutNote: string | null = null;
  let dernierMoisPaye: string | null = null;
  let fermeture: { statut: "Abandon" | "Exclu"; mois: string } | null = null;

  for (const ligne of lignesTriees) {
    for (const { mois, valeur } of ligne.mois) {
      const moisConcerne = moisISO(ligne.annee, mois);

      if (typeof valeur === "number") {
        paiements.push({ compteNumero: numero, type: "Cotisation", moisConcerne, montant: Math.round(valeur * 100), origine: "import" });
        if (!dernierMoisPaye || comparerMois(moisConcerne, dernierMoisPaye) > 0) dernierMoisPaye = moisConcerne;
        continue;
      }

      if (valeur === null) continue;

      const texte = valeur.trim();
      if (/^adh[ée]sion/i.test(texte)) {
        const date = analyserDateFrancaise(texte);
        if (date && (!debutNote || comparerMois(date, debutNote) < 0)) debutNote = date;
        continue;
      }

      if (/^aband/i.test(texte) || /^exclu/i.test(texte)) {
        if (!fermeture) {
          const statut = /^aband/i.test(texte) ? "Abandon" : "Exclu";
          const moisFermeture = dernierMoisPaye ? moisConcerne : moisConcerne;
          fermeture = { statut, mois: dernierMoisPaye ?? moisPrecedent(moisConcerne) };
          if (!dernierMoisPaye) {
            anomalies.push({
              compteNumero: numero,
              type: "fermeture_sans_paiement_prealable",
              message: `Fermeture (${statut}) en ${moisFermeture} sans aucun paiement de cotisation précédent détecté (2024-2027) — fin de cotisation déduite de la position dans la grille, à vérifier.`,
            });
          }
        }
        continue;
      }

      anomalies.push({
        compteNumero: numero,
        type: "annotation_non_reconnue",
        message: `Cellule "${texte}" (${moisConcerne}) non reconnue (ni montant, ni Adhésion, ni Abandon/Exclu) — ignorée, à vérifier manuellement.`,
      });
    }
  }

  return { paiements, debutNote, fermeture };
}

function determinerFraisAdhesion(
  numero: number,
  lignes: LigneAnnuelle[],
  anomalies: Anomalie[]
): { fraisAdhesionDus: number; paiementAdhesion: PaiementFinal | null } {
  for (const ligne of [...lignes].sort((a, b) => a.annee - b.annee)) {
    const v = ligne.fraisAdhesionCellule;
    if (v === null) continue;

    if (typeof v === "number" && v > 0) {
      const montant = Math.round(v * 100);
      if (montant < 12000) {
        anomalies.push({
          compteNumero: numero,
          type: "frais_adhesion_partiel",
          message: `Frais d'adhésion partiellement réglé : ${v} € sur 120 € (${ligne.annee}) — reste dû à vérifier.`,
        });
      }
      return {
        fraisAdhesionDus: 12000,
        paiementAdhesion: {
          compteNumero: numero,
          type: "Adhesion",
          moisConcerne: moisISO(ligne.annee, 1),
          montant,
          origine: "import",
        },
      };
    }

    if (typeof v === "string" && /impay/i.test(v)) {
      return { fraisAdhesionDus: 12000, paiementAdhesion: null };
    }

    if (typeof v === "string" && v.trim().toUpperCase() === "X") {
      // Correction (le trésorier avait d'abord indiqué un décès, puis rectifié) :
      // "X" signale une EXCLUSION du compte, sans lien avec le frais d'adhésion
      // lui-même ni date précisée. Aucune fermeture n'est déduite automatiquement
      // ici (pas de date) — à rapprocher manuellement pour clôturer le compte en
      // "Exclu" avec la bonne date de fin de cotisation.
      anomalies.push({
        compteNumero: numero,
        type: "exclusion_signalee_grille",
        message: `Une exclusion a été signalée par « X » dans la colonne Frais adhésion (${ligne.annee}), sans date précisée — à rapprocher manuellement pour clôturer le compte (statut "Exclu").`,
      });
      continue;
    }

    if (typeof v === "string") {
      anomalies.push({
        compteNumero: numero,
        type: "frais_adhesion_non_reconnu",
        message: `Cellule "Frais adhésion" = "${v}" (${ligne.annee}) non reconnue — traitée comme « aucun frais ».`,
      });
    }
  }
  return { fraisAdhesionDus: 0, paiementAdhesion: null };
}

export function construireImport(
  cotisations: Map<number, LigneAnnuelle[]>,
  listing: Map<number, GroupeCompte>
): { comptes: CompteFinal[]; personnes: PersonneFinale[]; paiements: PaiementFinal[]; anomalies: Anomalie[] } {
  const anomalies: Anomalie[] = [];
  const comptes: CompteFinal[] = [];
  const personnes: PersonneFinale[] = [];
  const paiements: PaiementFinal[] = [];

  const numerosCotisation = new Set(cotisations.keys());
  const numerosListing = new Set(listing.keys());

  for (const n of numerosCotisation) {
    if (!numerosListing.has(n)) {
      anomalies.push({
        compteNumero: n,
        type: "absent_listing",
        message: `Compte présent dans COTISATION mais absent du classeur LISTING ADHERENTS — probablement un nouvel adhérent pas encore ajouté au listing.`,
      });
    }
  }
  for (const n of numerosListing) {
    if (!numerosCotisation.has(n)) {
      anomalies.push({
        compteNumero: n,
        type: "absent_cotisation_recente",
        message: `Compte présent dans LISTING mais absent des feuilles COTISATION 2024-2027 — probablement clos avant 2024, ou pas encore démarré.`,
      });
    }
  }

  for (const numero of new Set([...numerosCotisation, ...numerosListing])) {
    const lignes = cotisations.get(numero) ?? [];
    const groupe = listing.get(numero) ?? null;

    const derniereLigne = [...lignes].sort((a, b) => b.annee - a.annee)[0] ?? null;
    const { paiements: paiementsCotisation, debutNote, fermeture } = transformerCompte(numero, lignes, anomalies);
    const { fraisAdhesionDus, paiementAdhesion } = determinerFraisAdhesion(numero, lignes, anomalies);

    paiements.push(...paiementsCotisation);
    if (paiementAdhesion) paiements.push(paiementAdhesion);

    const nomPayeur = derniereLigne?.nom ?? groupe?.titulaire.nom ?? "?";
    const prenomsPayeur = derniereLigne?.prenoms ?? groupe?.titulaire.prenom ?? "?";
    const formule = (derniereLigne?.formule ?? (groupe?.titulaire.formule === "FAMILLE" ? "Famille" : "Individuel")) as
      | "Famille"
      | "Individuel";

    const dateEntreeListing = groupe?.titulaire.dateEntree ? dateVersMoisISO(groupe.titulaire.dateEntree) : null;
    const premiereAnneeApparition = lignes.length > 0 ? Math.min(...lignes.map((l) => l.annee)) : null;
    // La date LISTING ne s'applique à CE numéro que si le compte existe déjà dans la
    // grille cette année-là (sinon elle vient d'un ancien compte, ex. scission familiale
    // à 65 ans ou changement de titulaire : la personne réapparaît sous un nouveau N°
    // avec sa date d'entrée d'origine recopiée).
    const dateEntreeApplicable =
      dateEntreeListing && (premiereAnneeApparition === null || Number(dateEntreeListing.slice(0, 4)) >= premiereAnneeApparition)
        ? dateEntreeListing
        : null;
    if (dateEntreeListing && !dateEntreeApplicable && premiereAnneeApparition !== null) {
      anomalies.push({
        compteNumero: numero,
        type: "date_entree_anterieure_au_compte",
        message: `LISTING "DATE ENTRÉE" (${dateEntreeListing}) précède la première apparition du compte dans la grille (${premiereAnneeApparition}) — probablement une scission familiale ou un changement de titulaire ; date ignorée pour ce numéro.`,
      });
    }

    let debutCotisation: string;
    if (debutNote && dateEntreeApplicable && debutNote !== dateEntreeApplicable) {
      anomalies.push({
        compteNumero: numero,
        type: "date_entree_divergente",
        message: `Date de début de cotisation divergente : note "Adhésion" = ${debutNote}, LISTING "DATE ENTRÉE" = ${dateEntreeApplicable}. La note de cotisation est retenue.`,
      });
      debutCotisation = debutNote;
    } else if (debutNote) {
      debutCotisation = debutNote;
    } else if (dateEntreeApplicable) {
      debutCotisation = dateEntreeApplicable;
    } else {
      const premierPaiement = [...paiementsCotisation].sort((a, b) => comparerMois(a.moisConcerne ?? "9999", b.moisConcerne ?? "9999"))[0];
      debutCotisation = premierPaiement?.moisConcerne ?? (premiereAnneeApparition ? moisISO(premiereAnneeApparition, 1) : "2024-01-01");
      anomalies.push({
        compteNumero: numero,
        type: "debut_cotisation_deduit",
        message: `Aucune date d'entrée fiable (ni note "Adhésion", ni LISTING applicable) — début de cotisation déduit du premier paiement trouvé (${debutCotisation}).`,
      });
    }

    // Décès du titulaire : ferme le compte seulement pour une formule Individuelle
    // (pour une Famille, la fermeture automatique n'est pas supposée : signalée pour
    // décision humaine — changement de titulaire ou clôture, section 5.8).
    let statut: CompteFinal["statut"] = "Actif";
    let finCotisation: string | null = null;

    const titulaireDecesMois = groupe?.titulaire.dateDeces ? dateVersMoisISO(groupe.titulaire.dateDeces) : null;

    if (fermeture) {
      statut = fermeture.statut;
      finCotisation = fermeture.mois;
    }

    if (titulaireDecesMois) {
      if (formule === "Individuel") {
        if (fermeture) {
          anomalies.push({
            compteNumero: numero,
            type: "deces_et_fermeture_grille",
            message: `Décès du titulaire (${titulaireDecesMois}) ET fermeture détectée dans la grille (${fermeture.statut}, ${fermeture.mois}) — les deux signaux divergent, décès retenu.`,
          });
        }
        statut = "Décédé";
        finCotisation = titulaireDecesMois;
      } else {
        anomalies.push({
          compteNumero: numero,
          type: "titulaire_decede_famille",
          message: `Le titulaire est décédé (${titulaireDecesMois}) pour un compte Famille — vérifier si un changement de titulaire est nécessaire (le compte reste Actif par défaut).`,
        });
      }
    }

    comptes.push({
      numero,
      nomPayeur,
      prenomsPayeur,
      formule,
      statut,
      debutCotisation,
      finCotisation,
      fraisAdhesionDus,
    });

    if (groupe) {
      const toutes: Array<{ p: PersonneBrute; role: "Titulaire" | "Personne à charge" }> = [
        { p: groupe.titulaire, role: "Titulaire" },
        ...groupe.personnesACharge.map((p) => ({ p, role: "Personne à charge" as const })),
      ];
      for (const { p, role } of toutes) {
        personnes.push({
          compteNumero: numero,
          role,
          sexe: p.sexe,
          nom: p.nom,
          prenom: p.prenom,
          dateEntree: p.dateEntree ? dateVersMoisISO(p.dateEntree) : null,
          dateNaissance: p.dateNaissance ? p.dateNaissance.toISOString().slice(0, 10) : null,
          pays: p.pays,
          dateDeces: p.dateDeces ? p.dateDeces.toISOString().slice(0, 10) : null,
          obsequesRapatriement: p.obsequesRapatriement,
        });
      }
    } else {
      anomalies.push({
        compteNumero: numero,
        type: "personnes_manquantes",
        message: `Aucune personne trouvée dans LISTING pour ce compte — aucune ligne "personnes" créée (titulaire inconnu).`,
      });
    }
  }

  return { comptes, personnes, paiements, anomalies };
}
