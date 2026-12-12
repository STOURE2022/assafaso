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
      "urgence deces",
      "que faire en cas de deces",
      "obseques",
      "quelqu un meurt",
      "qui contacter si meurt",
      "mort",
      "funerailles",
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
    question: "Quelle aide financière sans condition d'ancienneté ?",
    motsCles: ["aide financiere", "aide sans condition", "aide aux familles", "funerailles"],
    reponse: `ASOFASO verse une aide financière de ${euros(asofaso.aideFamilleSansCondition.montantEur)} aux familles (${asofaso.aideFamilleSansCondition.beneficiaires}) pour ${asofaso.aideFamilleSansCondition.usage}, sans condition d'ancienneté ni d'âge d'adhésion. ${asofaso.aideFamilleSansCondition.exclusion}`,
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
    motsCles: ["comment adherer", "devenir adherent", "rejoindre", "inscription", "candidature"],
    reponse:
      "L'adhésion est libre et volontaire pour toute personne majeure (18 ans minimum) acceptant les statuts et le règlement intérieur. La demande est adressée au Président puis soumise à l'Assemblée Générale. Le plus simple : contactez l'équipe sur WhatsApp depuis la page « Adhésion ».",
  },
  {
    id: "missions",
    question: "Quelles sont les missions d'ASOFASO ?",
    motsCles: ["mission", "objectif de l association", "que fait asofaso"],
    reponse:
      "ASOFASO est une association à but non lucratif engagée dans la sensibilisation aux obsèques en France et l'aide à l'accès à l'eau potable et aux denrées alimentaires auprès des populations démunies.",
  },
  {
    id: "contact",
    question: "Comment vous contacter ?",
    motsCles: ["contact", "telephone", "email", "mail", "adresse", "siege"],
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
    motsCles: ["espace membre", "espace adherent", "se connecter", "connexion", "mon compte"],
    reponse: "L'espace membres est accessible via le bouton « Espace membres » en haut du site — il permet aux adhérents de suivre leur compte et aux équipes de l'association de gérer les dossiers.",
  },
];
