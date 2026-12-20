import type { EntreeFaq } from "../lib/chatbot";
import { tarifsGaranties } from "./tarifsGaranties";

const { asofaso, laVoieEternelle, sadaqas, tableauRecapitulatif } = tarifsGaranties;

function euros(montant: number): string {
  return montant.toLocaleString("fr-FR") + " €";
}

export const chatbotFaq: EntreeFaq[] = [
  {
    id: "salutation",
    question: "Bonjour",
    motsCles: ["bonjour", "salut", "bonsoir", "coucou", "hello", "bonne journee"],
    reponse:
      "Bonjour et bienvenue sur le fil d'assistance ASOFASO ! Je peux répondre à vos questions sur l'adhésion, les tarifs, les garanties en cas de décès, les sadaqas ou nos coordonnées. Que souhaitez-vous savoir ?",
  },
  {
    id: "remerciement",
    question: "Merci",
    motsCles: ["merci", "au revoir", "parfait merci", "super merci"],
    reponse: "Avec plaisir ! N'hésitez pas si vous avez d'autres questions, ou contactez-nous directement sur WhatsApp depuis la page Adhésion.",
  },
  {
    id: "qui-es-tu",
    question: "Qui es-tu ?",
    motsCles: ["qui es tu", "tu es qui", "es tu un robot", "chatbot", "assistant virtuel"],
    reponse:
      "Je suis l'assistant du site ASOFASO. Je réponds à partir des informations officielles de l'association (adhésion, tarifs, garanties, sadaqas, contact) — pour toute démarche personnelle, l'équipe ASOFASO reste votre meilleur interlocuteur.",
  },
  {
    id: "frais-adhesion",
    question: "Quels sont les frais d'adhésion ?",
    motsCles: [
      "frais d adhesion",
      "cout adhesion",
      "prix adhesion",
      "combien coute l adhesion",
      "tarif adhesion",
      "frais d inscription",
      "prix pour adherer",
      "cout pour adherer",
      "combien pour adherer",
      "tarif pour adherer",
      "combien pour s inscrire",
      "prix pour s inscrire",
      "cout pour s inscrire",
      "combien coute l inscription",
      "frais inscription",
    ],
    reponse: `Les frais d'adhésion à ASOFASO dépendent de l'âge du nouvel adhérent :\n- ${asofaso.adhesion.dixHuitACinquanteNeuf.trancheAge} : ${euros(asofaso.adhesion.dixHuitACinquanteNeuf.fraisEur)}\n- ${asofaso.adhesion.soixanteASoixanteQuatre.trancheAge} : ${euros(asofaso.adhesion.soixanteASoixanteQuatre.fraisEur)}\n\nPlus de détails sur la page « Adhésion et garanties ».`,
  },
  {
    id: "cotisation",
    question: "Combien coûte la cotisation mensuelle ?",
    motsCles: ["cotisation", "mensualite", "par mois", "cotiser"],
    reponse: `La cotisation est de ${euros(asofaso.cotisation.montantMensuelEur)}/mois ${asofaso.cotisation.base}, soit ${euros(asofaso.cotisation.montantAnnuelEur)}/an.`,
  },
  {
    id: "delai-carence",
    question: "Y a-t-il un délai de carence ?",
    motsCles: ["delai de carence", "carence", "prise d effet", "delai d attente"],
    reponse: `Pour ASOFASO : aucun délai de carence pour les ${asofaso.adhesion.dixHuitACinquanteNeuf.trancheAge} (prise d'effet immédiate) ; ${asofaso.adhesion.soixanteASoixanteQuatre.delaiCarence.toLowerCase()} pour les ${asofaso.adhesion.soixanteASoixanteQuatre.trancheAge}.\nPour La Voie Éternelle : ${laVoieEternelle.delaiCarenceJours} jours (6 mois) obligatoire pour tout nouvel adhérent, ${laVoieEternelle.exceptionCarence.toLowerCase()}.`,
  },
  {
    id: "cellule-de-veille",
    question: "Comment fonctionne la cellule de veille ?",
    motsCles: [
      "cellule de veille",
      "deces",
      "decede",
      "decedee",
      "urgence deces",
      "que faire en cas de deces",
      "obseques",
      "quelqu un meurt",
      "qui contacter si meurt",
      "mort",
      "funerailles",
      "pere decede",
      "mere decedee",
      "proche decede",
      "comment signaler un deces",
      "deces d un adherent",
      "deces d un proche",
      "pere est decede",
      "mere est decedee",
    ],
    reponse: `En cas de décès d'un adhérent, en France ou hors de France, une cellule de veille active ${asofaso.celluleDeVeille.disponibilite} apporte un soutien ${asofaso.celluleDeVeille.soutien.join(", ")}.\nContacts : ${asofaso.celluleDeVeille.contacts.map((c) => `${c.nom} (${c.telAffiche})`).join(" · ")}.`,
  },
  {
    id: "deces-moins-6-mois",
    question: "Que se passe-t-il en cas de décès avant 6 mois d'adhésion ?",
    motsCles: ["deces avant 6 mois", "moins de 6 mois", "deces recent", "inhumation", "rapatriement"],
    reponse: `En cas de décès d'un adhérent en moins de 6 mois d'adhésion, ASOFASO prend en charge l'inhumation en France à hauteur de ${euros(asofaso.decesMoinsDe6MoisAdhesion.inhumationFranceEur)} et le rapatriement du corps à hauteur de ${euros(asofaso.decesMoinsDe6MoisAdhesion.rapatriementCorpsEur)}. Le billet aller-retour de l'accompagnateur n'est pas pris en charge dans ce cas.`,
  },
  {
    id: "aide-sans-condition",
    question: "Quelle aide financière après 6 mois d'adhésion ?",
    motsCles: ["aide financiere", "aide apres 6 mois", "carence", "aide aux familles", "funerailles"],
    reponse: `ASOFASO verse une aide financière de ${euros(asofaso.aideFamilleSansCondition.montantEur)} aux familles (${asofaso.aideFamilleSansCondition.beneficiaires}) pour ${asofaso.aideFamilleSansCondition.usage}, au bout de 6 mois de carence après l'adhésion. ${asofaso.aideFamilleSansCondition.exclusion}`,
  },
  {
    id: "voie-eternelle",
    question: "Qu'est-ce que La Voie Éternelle ?",
    motsCles: ["voie eternelle", "partenaire", "convention"],
    reponse: `La Voie Éternelle est le partenaire d'ASOFASO (convention établie entre les deux associations). Ses garanties : ${euros(laVoieEternelle.decesPaysOrigine.aideFamillesEur)} en cas de décès au pays d'origine (délai de traitement ${laVoieEternelle.decesPaysOrigine.delaiTraitementDossierJours} jours), jusqu'à ${euros(laVoieEternelle.decesHorsFranceHorsPaysOrigine.remboursementObsequesSurFacturePlafondEur)} de remboursement sur facture hors France et hors pays d'origine, et ${euros(laVoieEternelle.decesEnFrance.inhumationEur)} pour un décès en France (inhumation et rapatriement), avec billet accompagnateur plafonné à ${euros(laVoieEternelle.decesEnFrance.billetAllerRetourAccompagnateurPlafondEur)}.`,
  },
  {
    id: "tableau-recap",
    question: "Avez-vous un tableau récapitulatif des montants ?",
    motsCles: ["tableau recapitulatif", "recapitulatif", "montants", "combien je touche", "aides financieres"],
    reponse: tableauRecapitulatif
      .map(
        (l) =>
          `${l.formule} (${l.pays}) : plafond billet ${euros(l.plafondBilletEur)}, aide aux familles ${euros(l.aideFamillesEur)}, assistance décès pays d'origine ${euros(l.assistanceFinanciereDecesPaysOrigineEur)}, ASOFASO toute situation ${euros(l.asofasoTouteSituationEur)}.`
      )
      .join("\n"),
  },
  {
    id: "sadaqas",
    question: "Que sont les sadaqas d'ASOFASO ?",
    motsCles: ["sadaqa", "sadaqas", "oeuvre caritative", "don"],
    reponse: `ASOFASO soutient plusieurs sadaqas : ${sadaqas.join(" ; ")}.`,
  },
  {
    id: "changement-situation",
    question: "Dois-je signaler un changement de situation ?",
    motsCles: ["changement de situation", "changement d adresse", "mariage", "naissance", "divorce"],
    reponse: `Oui : tout changement de situation (adresse, mariage, naissance, divorce, décès) doit être signalé dans un délai de ${asofaso.declarationChangementSituationJours} jours.`,
  },
  {
    id: "comment-adherer",
    question: "Comment adhérer à ASOFASO ?",
    motsCles: [
      "comment adherer",
      "devenir adherent",
      "devenir membre",
      "rejoindre",
      "inscription",
      "candidature",
      "veux adherer",
      "voudrais adherer",
      "veux m inscrire",
      "voudrais m inscrire",
      "veux devenir membre",
      "comment devenir membre",
      "comment m inscrire",
      "comment faire pour adherer",
    ],
    reponse:
      "L'adhésion est libre et volontaire pour toute personne majeure (18 ans minimum) acceptant les statuts et le règlement intérieur. La demande est adressée au Président puis soumise à l'Assemblée Générale. Le plus simple : contactez l'équipe sur WhatsApp depuis la page « Adhésion ».",
  },
  {
    id: "missions",
    question: "Quelles sont les missions d'ASOFASO ?",
    motsCles: ["mission", "missions", "objectif de l association", "que fait asofaso"],
    reponse:
      "ASOFASO est une association à but non lucratif engagée dans la sensibilisation aux obsèques en France et l'aide à l'accès à l'eau potable et aux denrées alimentaires auprès des populations démunies.",
  },
  {
    id: "contact",
    question: "Comment vous contacter ?",
    motsCles: [
      "contact",
      "contacter",
      "telephone",
      "email",
      "mail",
      "adresse",
      "siege",
      "horaire",
      "horaires",
      "heure d ouverture",
      "heures d ouverture",
      "quand etes vous ouverts",
      "permanence",
      "reclamation",
      "signaler un probleme",
      "litige",
    ],
    reponse:
      "Siège : 3 Cours de Luzard, Noisiel (France). E-mail : soutraasofaso@gmail.com. Téléphones : +33 7 54 20 51 61 et +33 6 66 31 53 40. Permanence le dernier samedi du mois, de 09h à 18h.",
  },
  {
    id: "soutenir",
    question: "Comment soutenir l'association ?",
    motsCles: ["soutenir", "don", "iban", "legs", "faire un don"],
    reponse: "Vous pouvez soutenir ASOFASO par cotisation, don, legs ou souscription volontaire — les coordonnées bancaires (IBAN) sont sur la page « Nous soutenir ».",
  },
  {
    id: "espace-membres",
    question: "Comment accéder à l'espace membres ?",
    motsCles: [
      "espace membre",
      "espace membres",
      "espace adherent",
      "se connecter",
      "connexion",
      "mot de passe",
      "identifiant",
      "code de connexion",
      "acceder a mon espace",
      "me connecter",
      "mon espace",
    ],
    reponse:
      "L'espace membres est accessible via le bouton « Espace membres » en haut du site. Une fois connecté(e), vous pouvez suivre vos cotisations, télécharger vos reçus de paiement et envoyer une demande de mise à jour de vos coordonnées — l'équipe ASOFASO gère ensuite votre dossier.",
  },
  {
    id: "recu-paiement",
    question: "Comment obtenir un reçu de paiement ?",
    motsCles: ["recu de paiement", "justificatif de paiement", "attestation de paiement", "preuve de paiement"],
    reponse: "Vos reçus de paiement sont téléchargeables directement depuis votre « Espace membres », en face de chaque cotisation réglée.",
  },
  {
    id: "modifier-coordonnees",
    question: "Comment modifier mes coordonnées ou signaler un déménagement ?",
    motsCles: [
      "modifier mes coordonnees",
      "changer mes coordonnees",
      "mettre a jour mes coordonnees",
      "j ai demenage",
      "nouvelle adresse",
      "changer de telephone",
      "changer d email",
    ],
    reponse: `Connectez-vous à votre « Espace membres » pour envoyer une demande de mise à jour de vos coordonnées (adresse, téléphone, e-mail) — elle est ensuite validée par l'équipe ASOFASO. Rappel : tout changement de situation doit être signalé sous ${asofaso.declarationChangementSituationJours} jours.`,
  },
  {
    id: "resiliation",
    question: "Comment résilier mon adhésion ?",
    motsCles: [
      "resilier",
      "resiliation",
      "quitter l association",
      "me desinscrire",
      "desinscription",
      "arreter ma cotisation",
      "stopper mon adhesion",
      "demissionner",
      "demission",
      "combien de temps dure l adhesion",
      "duree de l adhesion",
    ],
    reponse:
      "L'adhésion n'a pas de durée limite : elle se poursuit tant que les cotisations sont à jour, jusqu'à démission, exclusion ou décès. Il n'y a pas de démarche de résiliation en ligne — pour vous retirer de l'association, contactez directement l'équipe ASOFASO (e-mail, téléphone ou lors de la permanence mensuelle).",
  },
  {
    id: "regle-21-ans",
    question: "Que se passe-t-il quand un enfant à charge atteint 21 ans ?",
    motsCles: ["21 ans", "enfant a charge", "age limite enfant", "enfant majeur", "fin de couverture enfant"],
    reponse:
      "Un enfant déclaré comme personne à charge n'est plus couvert au titre du compte familial à partir de 21 ans (sauf sursis exceptionnel accordé par l'administration). L'équipe ASOFASO alerte la famille avant cette échéance ; contactez-la pour régulariser la situation si besoin.",
  },
  {
    id: "age-limite-famille-65",
    question: "Que devient un compte famille quand le titulaire ou son conjoint atteint 65 ans ?",
    motsCles: ["age limite famille", "65 ans compte famille", "scission du compte", "compte scinde"],
    reponse:
      "Lorsque le titulaire ou son conjoint d'un compte Famille atteint 65 ans, ASOFASO peut lui créer un compte individuel dédié, sans nouveaux frais d'adhésion, pour continuer sa couverture séparément. Cette démarche est effectuée par l'équipe ASOFASO, pas par l'adhérent lui-même.",
  },
  {
    id: "adhesion-apres-65-ans",
    question: "Puis-je adhérer après 65 ans ?",
    motsCles: [
      "adherer apres 65 ans",
      "adhesion apres 65 ans",
      "nouvel adherent 65 ans",
      "trop vieux pour adherer",
      "age maximum adhesion",
      "age maximum pour adherer",
      "adherer 65",
      "65 ans adherer",
    ],
    reponse: `Oui, il n'y a pas d'âge maximum pour adhérer. Pour un nouvel adhérent à partir de 65 ans, l'aide complémentaire de La Voie Éternelle après 3 ans d'ancienneté est de ${euros(laVoieEternelle.aideConditionneeTroisAnsAnciennete.souscriptionAPartirDe65AnsEur)} (au lieu de ${euros(laVoieEternelle.aideConditionneeTroisAnsAnciennete.souscriptionAvant65AnsEur)} avant 65 ans) ; les frais et délais de carence exacts applicables à votre cas sont à confirmer avec l'équipe ASOFASO.`,
  },
  {
    id: "changement-formule",
    question: "Comment changer de formule (individuel ↔ famille) ?",
    motsCles: ["changer de formule", "passer en formule famille", "passer en formule individuelle", "ajouter une personne a charge", "retirer une personne a charge"],
    reponse: "Un changement de formule (Individuel ↔ Famille) ou l'ajout/retrait d'une personne à charge est traité par l'équipe ASOFASO — contactez-la directement pour effectuer la démarche.",
  },
  {
    id: "dirigeants",
    question: "Qui sont les dirigeants de l'association ?",
    motsCles: ["dirigeants", "bureau", "president", "qui dirige", "instances dirigeantes", "qui gere l association"],
    reponse: "La composition du bureau (président, trésorier, secrétaire…) est présentée sur la page « Le Bureau » du site.",
  },
  {
    id: "moyens-paiement",
    question: "Quels moyens de paiement acceptez-vous pour la cotisation ?",
    motsCles: ["moyen de paiement", "moyens de paiement", "payer par carte", "payer par virement", "mode de paiement", "payer par cheque", "payer en especes"],
    reponse:
      "Les cotisations peuvent être réglées par virement, carte, chèque ou Wero. Le virement reste le moyen le plus simple pour un rapprochement automatique — les coordonnées bancaires (IBAN) sont sur la page « Nous soutenir ». Pour tout autre moyen, contactez directement l'équipe ASOFASO.",
  },
  {
    id: "actualites-realisations",
    question: "Où voir vos actualités et réalisations ?",
    motsCles: ["actualites", "nouvelles de l association", "realisations", "projets finances", "actions menees"],
    reponse: "Nos dernières actualités et les projets que nous avons financés sont présentés sur les pages « Actualités » et « Nos actions » du site.",
  },
];
