import type { GroupeCompte, LigneAnnuelle, PersonneBrute } from "./lire";

export interface CompteFinal {
  numero: number;
  nomPayeur: string;
  prenomsPayeur: string;
  formule: "Famille" | "Individuel";
  statut: "Actif" | "Abandon" | "Décédé" | "Exclu";
  debutCotisation: string;
  dateAdhesionDeduite: boolean;
  dateEntreeRegistre: string | null;
  finCotisation: string | null;
  fraisAdhesionDus: number; // centimes
  numeroProvisoire: boolean;
}

export interface PaiementFinal {
  compteNumero: number;
  type: "Cotisation" | "Adhesion";
  moisConcerne: string | null;
  montant: number; // centimes
  anticipe: boolean;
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
  lienParente: "Enfant" | "Conjoint" | "Parent" | "Autre" | null;
}

export interface HistoriqueEvenement {
  compteNumero: number;
  typeEvenement:
    | "Adhesion"
    | "Abandon"
    | "Exclusion"
    | "Deces"
    | "ChangementFormule"
    | "ChangementTitulaire"
    | "ReadhesionProbable"
    | "Note";
  date: string | null;
  description: string;
  source: string | null;
}

export interface MoisNonRegle {
  compteNumero: number;
  periode: string;
}

export interface Anomalie {
  compteNumero: number | null;
  type: string;
  message: string;
}

const DATE_IMPORT = "2026-12-08"; // "date du jour" du prompt v2 (section 5.6)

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

function normaliserTexte(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase();
}

const MOIS_REGEX: Array<[RegExp, number]> = [
  [/JANV/, 1],
  [/FEVR/, 2],
  [/MARS/, 3],
  [/AVR/, 4],
  [/MAI/, 5],
  [/JUIN/, 6],
  [/JUIL/, 7],
  [/AOUT/, 8],
  [/SEPT/, 9],
  [/OCT/, 10],
  [/NOV/, 11],
  [/DEC/, 12],
];

/** Extrait "mois année" d'un texte français (ex. "ABANDON FEVRIER 2018"), avec
 *  repli sur la position de la cellule quand le texte n'en dit rien (section 2/5). */
function extraireMoisAnnee(texte: string, anneeDefaut: number, moisDefaut: number): string {
  const norm = normaliserTexte(texte);
  const anneeMatch = norm.match(/(20\d{2})/);
  const annee = anneeMatch ? Number(anneeMatch[1]) : anneeDefaut;
  const moisTrouve = MOIS_REGEX.find(([re]) => re.test(norm));
  const mois = moisTrouve ? moisTrouve[1] : moisDefaut;
  return moisISO(annee, mois);
}

/** Date exacte jj/mm/aaaa dans un texte (ex. "EXCLU LE 04/11/2023"). */
function extraireDateExacteISO(texte: string): string | null {
  const m = texte.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (!m) return null;
  const jour = m[1]!.padStart(2, "0");
  const mois = m[2]!.padStart(2, "0");
  let annee = Number(m[3]);
  if (annee < 100) annee += 2000;
  return `${annee}-${mois}-${jour}`;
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
 * Transforme les lignes annuelles d'un compte (toutes années, 2017-2027) en
 * paiements de cotisation, mois non réglés (X) et événements d'historique, en
 * détectant adhésion/abandon/exclusion. Toute annotation non reconnue est
 * signalée, jamais ignorée en silence (section 1 du prompt d'import v2).
 */
function transformerCompte(
  numero: number,
  lignes: LigneAnnuelle[],
  anomalies: Anomalie[]
): {
  paiements: PaiementFinal[];
  moisNonRegles: MoisNonRegle[];
  historique: HistoriqueEvenement[];
  debutNote: string | null;
  fermeture: { statut: "Abandon" | "Exclu"; mois: string } | null;
  datesAdhesionParAnnee: Map<number, string>;
} {
  const lignesTriees = [...lignes].sort((a, b) => a.annee - b.annee);
  const paiements: PaiementFinal[] = [];
  const moisNonRegles: MoisNonRegle[] = [];
  const historique: HistoriqueEvenement[] = [];
  let debutNote: string | null = null;
  let dernierMoisPaye: string | null = null;
  let fermeture: { statut: "Abandon" | "Exclu"; mois: string } | null = null;
  // Date exacte d'une note "Adhésion le jj/mm/aaaa" trouvée cette année-là
  // (par ex. "Adhésion le 02/09/2026") : réutilisée pour dater précisément le
  // paiement de frais d'adhésion de la même année (section 4), plutôt que le
  // 1er janvier par défaut quand seule l'année était connue.
  const datesAdhesionParAnnee = new Map<number, string>();
  // Une note (Adhésion, "devenue majeure", abandon/exclusion...) est souvent
  // recopiée telle quelle sur tous les mois suivants dans la grille Excel :
  // un seul événement d'historique par texte distinct, pas un par cellule.
  const textesHistoriqueVus = new Set<string>();

  for (const ligne of lignesTriees) {
    const source = `COTISATION ${ligne.annee}!L${ligne.ligneExcel}`;

    for (const { mois, valeur } of ligne.mois) {
      const moisConcerne = moisISO(ligne.annee, mois);

      if (typeof valeur === "number") {
        paiements.push({
          compteNumero: numero,
          type: "Cotisation",
          moisConcerne,
          montant: Math.round(valeur * 100),
          anticipe: comparerMois(moisConcerne, DATE_IMPORT.slice(0, 7) + "-01") > 0,
          origine: "import",
        });
        if (!dernierMoisPaye || comparerMois(moisConcerne, dernierMoisPaye) > 0) dernierMoisPaye = moisConcerne;
        continue;
      }

      if (valeur === null) continue;

      const texte = valeur.trim();
      if (!texte) continue;

      if (texte.toUpperCase() === "X") {
        moisNonRegles.push({ compteNumero: numero, periode: moisConcerne });
        continue;
      }

      if (/^adh[ée]sion/i.test(texte)) {
        const date = analyserDateFrancaise(texte);
        if (date && (!debutNote || comparerMois(date, debutNote) < 0)) debutNote = date;
        const dateExacteNote = extraireDateExacteISO(texte);
        if (dateExacteNote) datesAdhesionParAnnee.set(ligne.annee, dateExacteNote);
        if (!textesHistoriqueVus.has(`Adhesion|${texte}`)) {
          textesHistoriqueVus.add(`Adhesion|${texte}`);
          historique.push({ compteNumero: numero, typeEvenement: "Adhesion", date: extraireDateExacteISO(texte), description: texte, source });
        }
        continue;
      }

      if (/devenue?\s+majeur|devenu\s+majeur/i.test(texte) || /s[ée]paration.*famille/i.test(texte)) {
        if (!textesHistoriqueVus.has(`Note|${texte}`)) {
          textesHistoriqueVus.add(`Note|${texte}`);
          historique.push({ compteNumero: numero, typeEvenement: "Note", date: extraireDateExacteISO(texte), description: texte, source });
        }
        continue;
      }

      if (/^aband/i.test(texte) || /^exclu/i.test(texte)) {
        const estExclusion = /^exclu/i.test(texte);
        const statut: "Abandon" | "Exclu" = estExclusion ? "Exclu" : "Abandon";
        const dateExacte = extraireDateExacteISO(texte);
        const moisTexte = extraireMoisAnnee(texte, ligne.annee, mois);

        if (!fermeture) {
          fermeture = { statut, mois: estExclusion ? moisTexte : moisPrecedent(moisTexte) };
          if (!dernierMoisPaye && !estExclusion) {
            anomalies.push({
              compteNumero: numero,
              type: "fermeture_sans_paiement_prealable",
              message: `Abandon en ${moisTexte} sans aucun paiement de cotisation précédent détecté — fin de cotisation déduite de la position dans la grille, à vérifier.`,
            });
          }
          historique.push({
            compteNumero: numero,
            typeEvenement: estExclusion ? "Exclusion" : "Abandon",
            date: dateExacte ?? moisTexte,
            description: texte,
            source,
          });
        }
        continue;
      }

      anomalies.push({
        compteNumero: numero,
        type: "annotation_non_reconnue",
        message: `Cellule "${texte}" (${moisConcerne}, ${source}) non reconnue (ni montant, ni X, ni Adhésion, ni Abandon/Exclu) — ignorée, à vérifier manuellement.`,
      });
    }
  }

  return { paiements, moisNonRegles, historique, debutNote, fermeture, datesAdhesionParAnnee };
}

/**
 * Frais d'adhésion : additionne tous les montants numériques trouvés colonne
 * "Frais adhésion" sur les années d'un compte (gère les adhésions fractionnées,
 * section 4 du prompt v2 — ex. 80€ + 40€ = 120€), un paiement par année réglée.
 */
function determinerFraisAdhesion(
  numero: number,
  lignes: LigneAnnuelle[],
  anomalies: Anomalie[],
  datesAdhesionParAnnee: Map<number, string>
): { fraisAdhesionDus: number; paiementsAdhesion: PaiementFinal[] } {
  const paiementsAdhesion: PaiementFinal[] = [];
  let total = 0;
  let impaye = false;
  let vu = false;

  for (const ligne of [...lignes].sort((a, b) => a.annee - b.annee)) {
    const v = ligne.fraisAdhesionCellule;
    if (v === null) continue;

    if (typeof v === "number") {
      vu = true;
      if (v > 0) {
        const montant = Math.round(v * 100);
        total += montant;
        // Date exacte connue cette année-là (note "Adhésion le jj/mm/aaaa")
        // sinon 1er janvier par défaut (seule l'année est alors connue).
        const moisConcerne = datesAdhesionParAnnee.get(ligne.annee) ?? moisISO(ligne.annee, 1);
        paiementsAdhesion.push({ compteNumero: numero, type: "Adhesion", moisConcerne, montant, anticipe: false, origine: "import" });
      }
      continue;
    }

    if (typeof v === "string" && /impay/i.test(v)) {
      impaye = true;
      continue;
    }

    if (typeof v === "string" && v.trim().toUpperCase() === "X") continue;

    anomalies.push({
      compteNumero: numero,
      type: "frais_adhesion_non_reconnu",
      message: `Cellule "Frais adhésion" = "${v}" (${ligne.annee}) non reconnue — traitée comme « aucun frais ».`,
    });
  }

  if (total > 0 && total !== 12000) {
    anomalies.push({
      compteNumero: numero,
      type: "frais_adhesion_partiel",
      message: `Frais d'adhésion non soldé : ${(total / 100).toFixed(0)} € sur 120 € cumulés (paiements trouvés) — reste dû à vérifier.`,
    });
  }

  const fraisAdhesionDus = total > 0 || impaye || vu ? 12000 : 0;
  return { fraisAdhesionDus, paiementsAdhesion };
}

/** Cas particuliers énumérés par le prompt (section 5.7/5.8/5.10), non déductibles génériquement. */
const CAS_PARTICULIERS: Array<{ numero: number; typeEvenement: HistoriqueEvenement["typeEvenement"]; description: string }> = [
  {
    numero: 108788,
    typeEvenement: "ChangementTitulaire",
    description:
      "Compte repris sans interruption : CAMARA Abdoulaye (titulaire au listing, décédé le 09/10/2024) payé 2025-2027 sous le nom de MAÏGA Halimatou — titulaire non remplacé automatiquement, à valider (Q4).",
  },
  {
    numero: 108781,
    typeEvenement: "ChangementTitulaire",
    description:
      "Compte repris : DIAWARA Djélika (2017-2023) puis SOUGANE Aboubacar (à partir de 2024), probable conjointe devenue chef de famille — titulaire non remplacé automatiquement.",
  },
  {
    numero: 100006,
    typeEvenement: "ReadhesionProbable",
    description:
      "DEMBELE Monique : a payé oct-déc 2017 puis abandonné (ABANDON DÉC. 2017). Réapparaît probablement sous le N° 120365 (adhésion 08/12/2025, frais 120€) — comptes distincts, non fusionnés (Q5).",
  },
  {
    numero: 120365,
    typeEvenement: "ReadhesionProbable",
    description: "Probable ré-adhésion de DEMBELE Monique (compte 100006, abandon déc. 2017) — comptes distincts, non fusionnés (Q5).",
  },
  {
    numero: 118386,
    typeEvenement: "Note",
    description:
      "RASMUSSEN Pascal apparaît à la fois chef de famille de ce compte et adhérent individuel du compte 120035 (séparation +65 ans probable, 2026). Deux fiches personne distinctes créées (une par compte), non fusionnées — à vérifier.",
  },
  {
    numero: 120035,
    typeEvenement: "Note",
    description: "RASMUSSEN Pascal : voir compte 118386 (même personne probable, fiches non fusionnées).",
  },
];

/** Liens de parenté précisés manuellement (Q4, section 10 du prompt v2) : le
 *  listing ne distingue pas conjoint/enfant au-delà de titulaire/à charge. */
const LIENS_PARENTE_CONNUS: Array<{ numero: number; nom: string; prenom: string; lien: "Enfant" | "Conjoint" | "Parent" | "Autre" }> = [
  { numero: 119987, nom: "DOUMBIA", prenom: "Salimata", lien: "Conjoint" },
];

function lienParenteConnu(numero: number, nom: string, prenom: string): "Enfant" | "Conjoint" | "Parent" | "Autre" | null {
  const match = LIENS_PARENTE_CONNUS.find(
    (l) => l.numero === numero && l.nom.toUpperCase() === nom.toUpperCase() && l.prenom.toUpperCase() === prenom.toUpperCase()
  );
  return match?.lien ?? null;
}

export function construireImport(
  cotisations: Map<number, LigneAnnuelle[]>,
  listing: Map<number, GroupeCompte>
): {
  comptes: CompteFinal[];
  personnes: PersonneFinale[];
  paiements: PaiementFinal[];
  moisNonRegles: MoisNonRegle[];
  historique: HistoriqueEvenement[];
  anomalies: Anomalie[];
} {
  const anomalies: Anomalie[] = [];
  const comptes: CompteFinal[] = [];
  const personnes: PersonneFinale[] = [];
  const paiements: PaiementFinal[] = [];
  const moisNonRegles: MoisNonRegle[] = [];
  const historique: HistoriqueEvenement[] = [];

  const numerosCotisation = new Set(cotisations.keys());
  const numerosListing = new Set(listing.keys());

  for (const n of numerosCotisation) {
    if (!numerosListing.has(n) && n > 108780) {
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
        message: `Compte présent dans LISTING mais absent des feuilles COTISATION 2017-2027 — probablement clos avant 2017, ou pas encore démarré.`,
      });
    }
  }

  for (const numero of new Set([...numerosCotisation, ...numerosListing])) {
    const lignes = (cotisations.get(numero) ?? []).sort((a, b) => a.annee - b.annee);
    const groupe = listing.get(numero) ?? null;

    const derniereLigne = [...lignes].sort((a, b) => b.annee - a.annee)[0] ?? null;
    const {
      paiements: paiementsCotisation,
      moisNonRegles: moisNonReglesCompte,
      historique: historiqueCompte,
      debutNote,
      fermeture,
      datesAdhesionParAnnee,
    } = transformerCompte(numero, lignes, anomalies);
    const { fraisAdhesionDus, paiementsAdhesion } = determinerFraisAdhesion(numero, lignes, anomalies, datesAdhesionParAnnee);

    paiements.push(...paiementsCotisation, ...paiementsAdhesion);
    moisNonRegles.push(...moisNonReglesCompte);
    historique.push(...historiqueCompte);

    // Changements de formule dans le temps (section 5.9) : détectés génériquement
    // en comparant la formule d'une année sur l'autre.
    for (let i = 1; i < lignes.length; i++) {
      if (lignes[i]!.formule !== lignes[i - 1]!.formule) {
        historique.push({
          compteNumero: numero,
          typeEvenement: "ChangementFormule",
          date: moisISO(lignes[i]!.annee, 1),
          description: `Formule passée de "${lignes[i - 1]!.formule}" à "${lignes[i]!.formule}" entre ${lignes[i - 1]!.annee} et ${lignes[i]!.annee}.`,
          source: `COTISATION ${lignes[i]!.annee}!L${lignes[i]!.ligneExcel}`,
        });
      }
    }

    const nomPayeur = derniereLigne?.nom ?? groupe?.titulaire.nom ?? "?";
    const prenomsPayeur = derniereLigne?.prenoms ?? groupe?.titulaire.prenom ?? "?";
    // Le listing fait foi pour la formule actuelle (section 9, Q2) ; l'historique
    // des formules passées reste dans `historique` ci-dessus.
    const formule = (groupe?.titulaire.formule === "FAMILLE"
      ? "Famille"
      : groupe?.titulaire.formule === "INDIVIDUEL"
        ? "Individuel"
        : (derniereLigne?.formule ?? "Individuel")) as "Famille" | "Individuel";

    const dateEntreeListingBrute = groupe?.titulaire.dateEntree ? dateVersMoisISO(groupe.titulaire.dateEntree) : null;
    const premiereAnneeApparition = lignes.length > 0 ? Math.min(...lignes.map((l) => l.annee)) : null;
    const dateEntreeApplicable =
      dateEntreeListingBrute && (premiereAnneeApparition === null || Number(dateEntreeListingBrute.slice(0, 4)) >= premiereAnneeApparition)
        ? dateEntreeListingBrute
        : null;
    if (dateEntreeListingBrute && !dateEntreeApplicable && premiereAnneeApparition !== null) {
      const ecartJours = Math.abs(
        (new Date(dateEntreeListingBrute).getTime() - new Date(moisISO(premiereAnneeApparition, 1)).getTime()) / 86400000
      );
      anomalies.push({
        compteNumero: numero,
        type: "date_entree_anterieure_au_compte",
        message: `LISTING "DATE ENTRÉE" (${dateEntreeListingBrute}) précède la première apparition du compte dans la grille (${premiereAnneeApparition}, écart ${Math.round(ecartJours)} j) — probablement une scission familiale ou un changement de titulaire ; date ignorée pour ce numéro.`,
      });
    } else if (dateEntreeListingBrute && dateEntreeApplicable) {
      const premierPaiementDate = [...paiementsCotisation].sort((a, b) => comparerMois(a.moisConcerne ?? "9999", b.moisConcerne ?? "9999"))[0]
        ?.moisConcerne;
      if (premierPaiementDate) {
        const ecartJours = Math.abs((new Date(dateEntreeListingBrute).getTime() - new Date(premierPaiementDate).getTime()) / 86400000);
        if (ecartJours > 31) {
          anomalies.push({
            compteNumero: numero,
            type: "ecart_date_entree_premier_paiement",
            message: `LISTING "DATE ENTRÉE" (${dateEntreeListingBrute}) diffère de plus de 31 jours du premier paiement trouvé (${premierPaiementDate}) — non corrigé (section 5.1).`,
          });
        }
      }
    }

    let debutCotisation: string;
    let dateAdhesionDeduite = false;
    // Q7 (section 10 du prompt v2) : la DATE ENTRÉE du LISTING fait foi comme
    // date d'adhésion de référence, la note des cotisations en repli.
    if (dateEntreeApplicable && debutNote && dateEntreeApplicable !== debutNote) {
      anomalies.push({
        compteNumero: numero,
        type: "date_entree_divergente",
        message: `Date de début de cotisation divergente : LISTING "DATE ENTRÉE" = ${dateEntreeApplicable}, note "Adhésion" = ${debutNote}. La DATE ENTRÉE du listing est retenue (Q7).`,
      });
      debutCotisation = dateEntreeApplicable;
    } else if (dateEntreeApplicable) {
      debutCotisation = dateEntreeApplicable;
    } else if (debutNote) {
      debutCotisation = debutNote;
    } else {
      const premierPaiement = [...paiementsCotisation].sort((a, b) => comparerMois(a.moisConcerne ?? "9999", b.moisConcerne ?? "9999"))[0];
      debutCotisation = premierPaiement?.moisConcerne ?? (premiereAnneeApparition ? moisISO(premiereAnneeApparition, 1) : "2017-10-01");
      dateAdhesionDeduite = true;
      anomalies.push({
        compteNumero: numero,
        type: "debut_cotisation_deduit",
        message: `Aucune date d'entrée fiable (ni note "Adhésion", ni LISTING applicable) — début de cotisation déduit (${debutCotisation}) : date d'adhésion réelle inconnue, ne pas inventer de date explicite.`,
      });
    }

    let statut: CompteFinal["statut"] = "Actif";
    let finCotisation: string | null = null;

    const titulaireDecesMois = groupe?.titulaire.dateDeces ? dateVersMoisISO(groupe.titulaire.dateDeces) : null;

    if (fermeture) {
      statut = fermeture.statut === "Exclu" ? "Exclu" : "Abandon";
      finCotisation = fermeture.mois;
    }

    if (titulaireDecesMois) {
      historique.push({
        compteNumero: numero,
        typeEvenement: "Deces",
        date: groupe!.titulaire.dateDeces!.toISOString().slice(0, 10),
        description: `Décès du titulaire (${groupe!.titulaire.nom} ${groupe!.titulaire.prenom}).`,
        source: `LISTING ${groupe!.titulaire.feuille}`,
      });
      // Cotisations réglées après le décès (section 9) : signal qu'un autre
      // membre de la famille a continué de payer sur ce même compte — jamais
      // corrigé automatiquement, mais empêche de clôturer le compte à tort.
      const paiementApresDeces = paiementsCotisation.find((p) => p.moisConcerne && p.moisConcerne > titulaireDecesMois);
      if (paiementApresDeces) {
        anomalies.push({
          compteNumero: numero,
          type: "cotisation_apres_deces",
          message: `Cotisation(s) réglée(s) après le décès du titulaire (${titulaireDecesMois}, dernier exemple ${paiementApresDeces.moisConcerne}) — importé tel quel, compte laissé Actif, à vérifier.`,
        });
      }

      if (formule === "Individuel" && !paiementApresDeces) {
        if (fermeture) {
          anomalies.push({
            compteNumero: numero,
            type: "deces_et_fermeture_grille",
            message: `Décès du titulaire (${titulaireDecesMois}) ET fermeture détectée dans la grille (${fermeture.statut}, ${fermeture.mois}) — les deux signaux divergent, décès retenu.`,
          });
        }
        statut = "Décédé";
        finCotisation = titulaireDecesMois;
      } else if (formule !== "Individuel") {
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
      dateAdhesionDeduite,
      dateEntreeRegistre: dateEntreeListingBrute,
      finCotisation,
      fraisAdhesionDus,
      numeroProvisoire: numero >= 100001 && numero <= 100027,
    });

    if (groupe) {
      const toutes: Array<{ p: PersonneBrute; role: "Titulaire" | "Personne à charge" }> = [
        { p: groupe.titulaire, role: "Titulaire" },
        ...groupe.personnesACharge.map((p) => ({ p, role: "Personne à charge" as const })),
      ];
      for (const { p, role } of toutes) {
        if (role === "Personne à charge" && !p.prenom && !p.dateNaissance) {
          anomalies.push({
            compteNumero: numero,
            type: "personne_incomplete",
            message: `Personne "${p.nom}" sans prénom ni date de naissance (LISTING ${p.feuille}) — importée telle quelle.`,
          });
        }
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
          lienParente: lienParenteConnu(numero, p.nom, p.prenom),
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

  for (const cas of CAS_PARTICULIERS) {
    if (comptes.some((c) => c.numero === cas.numero)) {
      historique.push({ compteNumero: cas.numero, typeEvenement: cas.typeEvenement, date: null, description: cas.description, source: "prompt_import_v2" });
    }
  }

  return { comptes, personnes, paiements, moisNonRegles, historique, anomalies };
}
