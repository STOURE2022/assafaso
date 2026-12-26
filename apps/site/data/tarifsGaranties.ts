/**
 * Source unique des montants, délais et garanties du flyer ASOFASO / La Voie
 * Éternelle (voir claude_lecture/faso/suite_corrige/sources/INFOS_FLYER_ASOFASO.md).
 * Ne jamais dupliquer ces chiffres en dur ailleurs : toujours importer ce fichier.
 */

export interface ContactCelluleVeille {
  nom: string;
  telAffiche: string;
  telHref: string;
}

export const tarifsGaranties = {
  asofaso: {
    adhesion: {
      dixHuitACinquanteNeuf: {
        trancheAge: "18 à 59 ans",
        fraisEur: 120,
        delaiCarence: "Prise d'effet immédiate (pas de délai de carence)",
      },
      soixanteASoixanteQuatre: {
        trancheAge: "60 à 64 ans",
        fraisEur: 800,
        delaiCarence: "190 jours (6 mois) obligatoire, sauf accident de travail ou de circulation",
      },
    },
    cotisation: {
      montantMensuelEur: 10,
      montantAnnuelEur: 120,
      base: "pour chaque adhérent",
    },
    declarationChangementSituationJours: 30,
    celluleDeVeille: {
      disponibilite: "24h/24 et 7j/7",
      soutien: ["physique", "moral", "matériel"],
      contacts: [
        { nom: "Cheick Mamadou TRAORÉ", telAffiche: "06 09 36 62 42", telHref: "tel:+33609366242" },
        { nom: "Souleymane SACKO", telAffiche: "07 53 37 77 02", telHref: "tel:+33753377702" },
      ] satisfies ContactCelluleVeille[],
    },
    decesMoinsDe6MoisAdhesion: {
      inhumationFranceEur: 4000,
      rapatriementCorpsEur: 4000,
      billetAccompagnateur: "Non pris en charge",
    },
    aideFamilleSansCondition: {
      montantEur: 1000,
      beneficiaires: "conjoint(e), héritiers ou ayants droit",
      usage: "organisation des funérailles",
      exclusion: "Les défunts de moins de 13 ans ne peuvent pas bénéficier de cette aide.",
    },
  },

  laVoieEternelle: {
    fraisAdhesion: "Une convention est établie avec ASOFASO (aucun montant distinct communiqué).",
    delaiCarenceJours: 190,
    exceptionCarence: "Sauf accident de travail ou de circulation",
    declarationChangementSituationJours: 30,
    decesPaysOrigine: { aideFamillesEur: 2000, delaiTraitementDossierJours: 30 },
    decesHorsFranceHorsPaysOrigine: { remboursementObsequesSurFacturePlafondEur: 6000 },
    decesEnFrance: {
      inhumationEur: 6000,
      rapatriementCorpsEur: 6000,
      billetAllerRetourAccompagnateurPlafondEur: 700,
    },
    aideConditionneeTroisAnsAnciennete: {
      souscriptionAvant65AnsEur: 1000,
      souscriptionAPartirDe65AnsEur: 500,
      exclusion: "Les défunts de moins de 13 ans ne peuvent pas bénéficier de cette aide.",
    },
  },

  sadaqas: [
    "Forages et puits (sadaqa jariya)",
    "Dons de kits alimentaires au mois de Ramadan",
    "Dons de Corans et tapis de prière à un centre coranique",
    "Dons pécuniaires aux déplacés",
  ],

  /**
   * Intitulés ("+64 ans nouvel adhérent") repris tels quels du document
   * source, sans les faire correspondre nous-mêmes aux tranches 60-64 ans
   * des frais d'adhésion — l'écart de formulation vient du flyer lui-même.
   */
  tableauRecapitulatif: [
    {
      formule: "Formule famille et formule individuelle",
      pays: "Tous pays",
      plafondBilletEur: 700,
      aideFamillesEur: 1000,
      assistanceFinanciereDecesPaysOrigineEur: 2000,
      asofasoTouteSituationEur: 1000,
    },
    {
      formule: "Formule +64 ans nouvel adhérent",
      pays: "Tous pays",
      plafondBilletEur: 700,
      aideFamillesEur: 500,
      assistanceFinanciereDecesPaysOrigineEur: 2000,
      asofasoTouteSituationEur: 1000,
    },
  ],

  /**
   * Lecture chronologique déduite par recoupement des deux colonnes du
   * flyer — non écrite telle quelle sur le document source. Présentée
   * comme une synthèse pédagogique, jamais comme une clause officielle.
   */
  calendrierDeduit: [
    {
      periode: "Moins de 6 mois d'adhésion",
      intervenant: "ASOFASO",
      detail: "Inhumation en France (4 000 €) ou rapatriement du corps (4 000 €).",
    },
    {
      periode: "Après 6 mois d'adhésion",
      intervenant: "ASOFASO",
      detail: "Inhumation en France (4 000 €) ou rapatriement du corps (4 000 €) et aide financière aux familles (1 000 €).",
    },
    {
      periode: "Après le délai de carence de 190 jours",
      intervenant: "La Voie Éternelle",
      detail: "Aide de 2 000 € (décès au pays d'origine) ou jusqu'à 6 000 € (décès en France ou hors pays d'origine).",
    },
    {
      periode: "Après 3 ans d'ancienneté",
      intervenant: "La Voie Éternelle",
      detail: "Aide complémentaire de 1 000 € (souscription avant 65 ans) ou 500 € (souscription à partir de 65 ans).",
    },
  ],
};
