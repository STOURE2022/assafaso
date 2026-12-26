/**
 * Statuts et règlement intérieur d'ASOFASO, transcrits tels quels depuis les
 * PDF remis par l'administration (adoptés en assemblée générale à Noisiel le
 * 19 décembre 2026). Source unique pour la page « Statuts et règlement
 * intérieur » et pour les réponses du chatbot : ne jamais reformuler ni
 * corriger le texte ici — les éventuelles coquilles du document source sont
 * reproduites fidèlement, seule l'assemblée générale peut le modifier.
 */

export type Bloc = string | { liste: string[]; ordonnee?: boolean } | { sousTitre: string };

export interface Article {
  numero: string;
  titre?: string;
  blocs: Bloc[];
}

export interface TitreTexte {
  numero: string;
  libelle: string;
  articles: Article[];
}

export interface TexteOfficiel {
  id: "statuts" | "reglement-interieur";
  titre: string;
  description: string;
  fichierPdf: string;
  nomFichierTelechargement: string;
  adopteLe: string;
  lieu: string;
  mention: string;
  signataires: { role: string; nom: string }[];
  preambule: string[];
  titres: TitreTexte[];
}

export const statuts: TexteOfficiel = {
  id: "statuts",
  titre: "Statuts",
  description:
    "Le texte fondateur de l'association : dénomination, objectifs, adhésion, instances, ressources et conditions de modification ou de dissolution.",
  fichierPdf: "/documents/statuts-asofaso.pdf",
  nomFichierTelechargement: "Statuts ASOFASO.pdf",
  adopteLe: "19 décembre 2026",
  lieu: "Noisiel",
  mention: "Lu et approuvé en assemblée générale constitutive",
  signataires: [
    { role: "Le président de séance", nom: "Cheick Mamadou TRAORÉ" },
    { role: "La secrétaire de séance", nom: "Soumaïla TOU" },
  ],
  preambule: [],
  titres: [
    {
      numero: "Titre I",
      libelle: "Dénomination, Objectifs, Siège, Durée",
      articles: [
        {
          numero: "Article 1",
          blocs: ["Il est formé par les présents statuts une association à but non lucratif, régie par la loi du 1er juillet 1901."],
        },
        {
          numero: "Article 2",
          titre: "Dénomination",
          blocs: ["L'association prend la dénomination suivante : Association de Solidarité Familiale Soutra en abrégé « A.SO.FA.SO »."],
        },
        {
          numero: "Article 3",
          titre: "Objectifs",
          blocs: [
            "L'objectif principal de l'association est de mener des activités d'information et de sensibilisation à l'endroit des citoyens en France sur la problématique du décès et l'organisation des obsèques.",
            "Pour y parvenir, l'association devra :",
            {
              liste: [
                "Organiser des actions d'information sur la solidarité à développer en cas de la survenue d'un décès",
                "Nouer des relations de solidarité renforcée entre membre de l'association",
                "Informer les familles sur les possibilités de rapatriement de corps vers le pays d'origine",
                "Organiser des actions d'information sur les possibilités de prise en charge de la personne accompagnante",
                "Apporter à la famille du défunt une aide matérielle et morale",
                "Promouvoir le partenariat avec toute structure pouvant permettre d'atteindre les objectifs visés.",
              ],
            },
            "L'objectif secondaire de l'association est de mener des actions de solidarité auprès des populations démunies en Afrique et partout dans le monde par la réalisation des forages, des puits traditionnels, des dons pécuniaires et des denrées alimentaires.",
          ],
        },
        {
          numero: "Article 4",
          titre: "Siège",
          blocs: [
            "Le siège social de l'Association de Solidarité Familiale Soutra (A.SO.FA.SO) est situé à : Noisiel (77186) 3 cours du Luzard.",
            "Il pourra être transféré en toute autre localité en France, selon la décision de l'assemblée générale.",
            "Ses interventions s'étendront partout en France où cela sera nécessaire.",
          ],
        },
        {
          numero: "Article 5",
          titre: "Durée",
          blocs: [
            "La durée de vie de l'association est illimitée.",
            "Néanmoins, si la nécessité d'une dissolution devait intervenir, elle proviendrait de la compétence de la seule assemblée générale.",
          ],
        },
      ],
    },
    {
      numero: "Titre II",
      libelle: "Adhésion, Composition de l'association",
      articles: [
        {
          numero: "Article 6",
          titre: "Adhésion",
          blocs: [
            "L'adhésion à l'association est libre et volontaire pour toute personne âgée d'au moins 18 ans et 64 ans au plus, à la seule condition d'accepter les dispositions statutaires.",
            "Elle se fait sur demande adressée au (à la) président(e) du bureau exécutif, qui en informera l'assemblée générale pour approbation.",
          ],
        },
        {
          numero: "Article 7",
          titre: "Composition de l'association",
          blocs: [
            "L'association se compose des membres fondateurs, membres actifs et sympathisants.",
            {
              liste: [
                "Sont considérés comme membres fondateurs, toutes personnes physiques ou morales intéressées par la création de la présente association et ayant investi moralement, financièrement ou matériellement pour cette cause.",
                "Les membres actifs sont toutes personnes physiques ou morales, intéressées à la réalisation des buts de l'association, adhérant aux présents statuts et versant une cotisation dont le montant sera fixé par l'assemblée générale.",
                "Les membres sympathisants et les membres d'honneur sont toutes personnes physiques et morales qui s'intéressent à l'objet de l'association, désireuses de concourir matériellement, financièrement et moralement à la réalisation de ses buts, et adhérant aux présents statuts.",
              ],
              ordonnee: true,
            },
          ],
        },
        {
          numero: "Article 8",
          titre: "Perte de la qualité de membre",
          blocs: [
            "La qualité de membre se perd :",
            {
              liste: [
                "Par décès",
                "Par démission, celle-ci devant parvenir au bureau exécutif dans un délai de 15 jours minimum et 30 jours au maximum, avant la tenue de l'assemblée générale ordinaire. Aussi le bureau exécutif peut convoquer une assemblée générale extraordinaire, qui se prononcera sur la question.",
                "Par défaut de paiement de la cotisation pendant trois (3) mois.",
                "Par exclusion (radiation) prononcée par le bureau exécutif après convocation de l'assemblée générale pour motif grave ; le membre intéressé ayant été appelé et entendu au préalable, pour fournir des explications. La décision de l'assemblée générale est sans appel. Elle ne peut donner lieu à aucune action judiciaire quelconque ni à une revendication sur les cotisations déjà acquittées ou sur les biens de l'association.",
              ],
              ordonnee: true,
            },
          ],
        },
      ],
    },
    {
      numero: "Titre III",
      libelle: "Instances, Organes et Fonctionnement",
      articles: [
        {
          numero: "Article 9",
          titre: "Instances et organes",
          blocs: ["Les instances et les organes de l'association sont : l'assemblée générale et le bureau exécutif."],
        },
        {
          numero: "Article 10",
          titre: "Assemblée générale",
          blocs: [
            "L'assemblée générale est l'instance suprême. Elle est composée de tous les membres de l'association.",
            "Elle se réunit deux (4) fois par an sur convocation du (de la) président(e) du bureau exécutif.",
            "Elle peut se tenir en session extraordinaire à chaque fois que cela est nécessaire.",
            "Toutes les réunions de l'assemblée générale se tiennent sur convocation du (de la) président(e) du bureau exécutif ou par voie de presse.",
            "Elles se font au minimum 15 jours avant l'ordre du jour.",
            "Les assemblées générales extraordinaires peuvent se tenir sur demande de chacun des membres. Pour ce faire, l'intéressé doit saisir le bureau exécutif pour exprimer ce besoin.",
            "Outre les sujets inscrits à l'ordre du jour, toute autre préoccupation peut être examinée.",
            "Les délibérations des différentes assemblées font l'objet de procès-verbaux signés par le (la) président(e) de séance et le (la) secrétaire de séance.",
            "Ses attributions sont :",
            {
              liste: [
                "Elire les membres du bureau exécutif",
                "Entériner l'adhésion de nouveaux membres",
                "Définir les grandes orientations de l'association",
                "Adopter et modifier les statuts et règlements intérieurs",
                "Fixer les montants des cotisations des membres",
                "Décider de la création en son sein de tout instrument technique de travail ou de réflexion",
                "Approuver les rapports techniques et financiers du bureau exécutif",
                "Prendre des mesures disciplinaires",
                "Décider de la liquidation de l'association",
                "Décider de l'affiliation avec toute autre association poursuivant le même but ou toute organisation similaire.",
              ],
            },
          ],
        },
        {
          numero: "Article 11",
          blocs: [
            "Toutes les décisions de l'assemblée générale sont prises à la majorité simple.",
            "Elles sont constatées par les procès-verbaux du (de la) président(e) et du (de la) secrétaire de séance.",
            "Toutes les décisions relatives à l'admission, l'exclusion d'un membre, la modification des statuts et règlement intérieur, la dissolution ; exigent la majorité des deux tiers (2/3) des membres de l'assemblée générale.",
          ],
        },
        {
          numero: "Article 12",
          titre: "Bureau exécutif",
          blocs: [
            "Le bureau exécutif est l'organe d'administration de l'association.",
            "À ce titre, il exécute toutes les décisions émanant de l'assemblée générale.",
            "Il se réunit au minimum une (1) fois par an. Ses décisions sont prises à la majorité des deux tiers (2/3) des voix de ses membres.",
            "En cas de décès ou de démission d'un ou de plusieurs membres du bureau exécutif égal à un tiers (1/3) du nombre fixé par les statuts, l'assemblée nomme les membres complémentaires.",
            "Le bureau exécutif pourra se tenir de façon extraordinaire sur convocation du (de la) président(e) ou sur demande de ses membres adressée au (à la) président(e).",
            "Le bureau exécutif est composé de quatre (06) membres qui sont :",
            {
              liste: [
                "Le (la) président(e)",
                "Le (la) vice-président(e)",
                "Le (la) chargé(e) de projets",
                "Le (la) trésorier(e)",
                "Le (la) trésorier(e) adjoint(e)",
                "Le (la) secrétaire.",
              ],
              ordonnee: true,
            },
          ],
        },
        {
          numero: "Article 13",
          blocs: ["Les membres du bureau exécutif sont élus en assemblée générale pour une période de trois (03) ans renouvelable."],
        },
        {
          numero: "Article 14",
          blocs: ["En cas de vacances d'un poste, l'intéressé sera remplacé par un membre sur décision de l'assemblée générale."],
        },
        {
          numero: "Article 15",
          blocs: [
            "Les délibérations du bureau exécutif sont constatées par les procès-verbaux de réunion cosignés par le (la) président(e) et le (la) secrétaire de séance.",
          ],
        },
      ],
    },
    {
      numero: "Titre IV",
      libelle: "Les ressources",
      articles: [
        {
          numero: "Article 16",
          blocs: [
            "Les ressources de l'association sont :",
            {
              liste: [
                "Les cotisations de ses membres fixées à dix (10) euros par mois",
                "Les subventions, dons et legs",
                "Les autres sources et moyens de financement légaux (carte de membre, recette des manifestations par exemple)",
                "Les souscriptions volontaires des membres.",
              ],
            },
            "Un compte bancaire au nom de l'association sera ouvert dans une banque pour sécuriser les ressources générées.",
          ],
        },
      ],
    },
    {
      numero: "Titre V",
      libelle: "Modification des statuts et dissolution",
      articles: [
        {
          numero: "Article 17",
          blocs: [
            "Les statuts peuvent être modifiés par décision de l'assemblée générale ordinaire, prise à la majorité des deux (2/3) des membres, sur proposition du bureau exécutif.",
            "La décision de modification peut être également prise par une assemblée générale extraordinaire.",
            "La dissolution sera également prononcée dans les mêmes conditions.",
          ],
        },
        {
          numero: "Article 18",
          blocs: ["Les présents statuts seront déposés conformément à la loi.", "Le dépôt sera renouvelé lors de toute modification."],
        },
      ],
    },
  ],
};

export const reglementInterieur: TexteOfficiel = {
  id: "reglement-interieur",
  titre: "Règlement intérieur",
  description:
    "Il complète et précise les statuts : adhésion, accompagnement en cas de décès, organisation du bureau, droits d'adhésion et cotisations, discipline et sanctions.",
  fichierPdf: "/documents/reglement-interieur-asofaso.pdf",
  nomFichierTelechargement: "Règlement intérieur ASOFASO.pdf",
  adopteLe: "19 décembre 2026",
  lieu: "Noisiel",
  mention: "Lu et approuvé en assemblée générale",
  signataires: [
    { role: "Le président", nom: "Cheick Mamadou TRAORÉ" },
    { role: "Le secrétaire général", nom: "Soumaïla TOU" },
  ],
  preambule: [
    "L'Association de Solidarité Familiale Soutra (A.SO.FA.SO) est une association à caractère social, à but non lucratif qui interdit toute discussion religieuse, toute discrimination ethnique ou régionaliste. Elle est animée de nobles idéaux et veut contribuer essentiellement à l'information et à la sensibilisation des citoyens en France sur la problématique du décès et l'organisation des obsèques.",
    "ASOFASO mène aussi des actions de solidarité auprès des populations démunies notamment en Afrique et si possible partout dans le monde par la réalisation des forages, des puits traditionnels, des dons pécuniaires et des denrées alimentaires.",
    "Le présent règlement intérieur complète et précise les statuts. Il a pour objet d'assurer le bon fonctionnement de tous les organes et une gestion saine des ressources de l'association.",
    "Le respect de ces dispositions est obligatoire pour tous les adhérents sous peine de sanction.",
  ],
  titres: [
    {
      numero: "Titre I",
      libelle: "Création - Adhésion - Démission - Décès",
      articles: [
        {
          numero: "Article 1",
          blocs: ["L'Association de Solidarité Familiale Soutra (A.SO.FA.SO) est créée dans le souci de venir en aide aux familles en deuil."],
        },
        {
          numero: "Article 2",
          blocs: [
            "L'Association de Solidarité Familiale Soutra (A.SO.FA.SO) est libre et volontaire.",
            "Peut y adhérer toute personne âgée d'au moins 18 ans et 64 ans au plus, jouissant de ses droits civiques, acceptant les statuts et les dispositions du présent règlement intérieur. L'adhésion se fait sur demande adressée au (à la) président(e) qui la soumet à l'Assemblée Générale pour approbation.",
          ],
        },
        {
          numero: "Article 3",
          blocs: [
            "Avant toute démission, l'intéressé doit en informer le (la) président(e) du bureau exécutif, se mettre à jour des cotisations et honorer les autres engagements vis-à-vis de l'association.",
          ],
        },
        {
          numero: "Article 4",
          blocs: [
            {
              liste: [
                "En cas de décès d'un adhérent, l'association se charge de toutes les démarches administratives en vue des obsèques ou du rapatriement.",
                "En cas de décès d'un membre du bureau après de bons et loyaux services rendus, l'association se réserve le droit de lui rendre des hommages mérités.",
              ],
              ordonnee: true,
            },
          ],
        },
        {
          numero: "Article 5",
          blocs: [
            "ASOFASO, dans le cadre de sa mission de solidarité et d'entraide, accompagne ses adhérents et leurs familles en cas de décès, sans distinction d'origine ou de religion.",
            "L'accompagnement peut notamment comprendre l'assistance administrative, l'organisation et/ou la participation au rapatriement du défunt, le soutien matériel ou financier prévu par l'association, la présentation des condoléances ainsi que l'accompagnement de la famille durant cette épreuve.",
            "Lorsque le défunt est de confession musulmane, l'accompagnement peut inclure, selon les possibilités de l'association, une assistance dans l'organisation des obsèques conformément aux rites funéraires musulmans.",
            "Lorsque le défunt est d'une autre confession, ASOFASO apporte à la famille le même soutien humain, administratif, logistique et financier prévu pour ses adhérents. Les rites religieux propres à la confession du défunt demeurent sous la responsabilité de sa famille et/ou des représentants de son culte.",
            "Aucun membre d'ASOFASO ne peut être contraint de participer personnellement à un acte ou à une cérémonie religieuse contraire à ses convictions. Cette disposition ne fait toutefois pas obstacle à la présence respectueuse aux côtés de la famille, à la présentation des condoléances ou à toute autre forme de soutien et de solidarité compatible avec les convictions de chacun.",
            "Les modalités et montants de prise en charge sont déterminés conformément aux dispositions du présent règlement intérieur et s'appliquent équitablement aux adhérents remplissant les mêmes conditions.",
          ],
        },
      ],
    },
    {
      numero: "Titre II",
      libelle: "Organisation - Administration",
      articles: [
        {
          numero: "Article 5",
          blocs: ["L'Assemblée Générale et le bureau exécutif sont respectivement l'instance et l'organe de l'association."],
        },
        {
          numero: "Article 6",
          blocs: [
            "L'Assemblée Générale est l'instance suprême. Elle approuve toutes les décisions du bureau exécutif et autres orientations de l'association. Ses décisions sont prises à la majorité simple.",
          ],
        },
        {
          numero: "Article 7",
          blocs: [
            "Le bureau exécutif est élu à la majorité simple par l'assemblée générale pour un mandat de 3 ans ; ce mandat peut être renouvelé si l'assemblée générale le juge nécessaire.",
            "Le bureau exécutif est l'organe d'exécution de l'association. À ce titre, il se prononce sur tous les problèmes touchant la vie de l'association. Il fixe les dates de réunion de l'Assemblée Générale et il en informe tous les membres dans un délai de quinze (15) jours minimum et trente (30) jours maximum.",
            "Toutes les réunions doivent faire l'objet d'un procès-verbal cosigné par le (la) président(e) et le (la) secrétaire de séance.",
            "Les décisions du bureau exécutif sont toujours prises à la majorité des 2/3 des voix des membres.",
          ],
        },
        {
          numero: "Article 8",
          blocs: [
            "Le bureau exécutif est composé de six (06) membres qui sont :",
            {
              liste: [
                "Le (la) président(e)",
                "Le (la) vice-président(e)",
                "Le (la) trésorier(e) général(e)",
                "Le (la) trésorier(e) général(e) adjoint",
                "Le (la) chargé(e) de projets",
                "Le (la) secrétaire général",
              ],
              ordonnee: true,
            },
            { sousTitre: "Rôles et responsabilités des membres du bureau" },
            { sousTitre: "Le (la) président(e)" },
            "Il est chargé(e) de la direction générale de l'association dont il ou elle assure le bon fonctionnement ; d'entreprendre toute initiative pouvant contribuer à la réalisation de l'objet de l'association.",
            "Il ou elle a en outre les pouvoirs suivants :",
            {
              liste: [
                "l'ordonnance de toutes les opérations financières,",
                "la représentation de l'association vis-à-vis de l'Etat, de toute administration publique ou privée et de tout bien ainsi que l'accomplissement de tous les actes que comporte cette représentation ;",
                "Il ou elle décide de l'exercice de toutes actions judiciaires tant en demandant qu'en défendant ;",
                "Il (elle) arrête l'ordre du jour des réunions de l'assemblée.",
              ],
            },
            { sousTitre: "Le (la) vice-président(e)" },
            "Il (elle) remplace le (la) président(e) en cas d'empêchement et l'assiste dans ses attributions.",
            "Il (elle) gère les relations internes et externes de l'association.",
            "Il (elle) recense les cas sociaux désespérés des adhérents et les soumet au bureau exécutif.",
            { sousTitre: "Le (la) trésorier(e)" },
            "Il (elle) a qualité de percevoir au nom de l'association toute somme et de régler toute somme due par l'association et justifiant tout paiement effectué.",
            "Il (elle) signe les chèques avec le président et encaisse les droits d'adhésion, les cotisations, les subventions, les dons et legs tout en rendant compte au bureau exécutif.",
            "Il (elle) exécute les ordres de financement des activités avec l'accord du président.",
            "Il ou elle présente le bilan financier annuel lors de l'assemblée générale.",
            { sousTitre: "Le (la) secrétaire général(e)" },
            "Le (la) Secrétaire général(e) est chargé(e) principalement de la gestion administrative, du suivi des décisions et de la bonne organisation de la vie associative. Il (elle) veille au bon fonctionnement administratif de l'association et assure la circulation des informations entre les membres et les instances dirigeantes.",
            "Il (elle) assure le secrétariat lors des réunions (animation et bon déroulement) de l'Assemblée Générale et du bureau exécutif.",
            "Il (elle) rédige les PV de réunion et assure en même temps la gestion des archives de l'association.",
            "Il (elle) est le porte-parole de l'association.",
          ],
        },
      ],
    },
    {
      numero: "Titre III",
      libelle: "Ressources - Gestion - Dépenses",
      articles: [
        {
          numero: "Article 9",
          blocs: [
            "Les ressources de l'association proviennent :",
            {
              liste: [
                "Du droit d'adhésion des membres",
                "Des cotisations des membres",
                "Des souscriptions volontaires, des subventions, des dons et legs ou de toutes autres ressources générées.",
              ],
              ordonnee: true,
            },
          ],
        },
        {
          numero: "Article 10",
          blocs: [
            {
              liste: [
                "Le droit d'adhésion pour la tranche d'âge de 18 - 59 ans est fixé à 120,00 € payable une seule fois durant l'adhésion et le montant de la cotisation annuelle à 120,00 €, soit 10,00 € par mois.",
                "Le droit d'adhésion pour la tranche d'âge de 60 - 64 ans est fixé à 800,00 € payable une seule fois durant l'adhésion et le montant de la cotisation annuelle à 120,00 €, soit 10,00 € par mois.",
                "À partir de 65 ans, les couples déjà membres de l'association sont séparés et chacun cotise 120,00 €/an soit 10,00 €/mois.",
              ],
              ordonnee: true,
            },
            "Ce montant peut être modifié par décision du bureau exécutif prise à la majorité des ¾, ou suivant proposition des membres ou compte tenu des nécessités.",
            "Les ressources servent à financer les dépenses de l'association.",
          ],
        },
        {
          numero: "Article 11",
          blocs: ["En cas d'insuffisance de ressources, l'association peut recourir à des souscriptions volontaires des adhérents."],
        },
        {
          numero: "Article 12",
          blocs: [
            "Les fonds de l'Association de Solidarité Familiale Soutra (A.SO.FA.SO) sont domiciliés dans un compte bancaire de la place. Ces fonds sont décaissés à la double signature du (de la) président(e) et du (de la) trésorier(e).",
            "En cas d'empêchement ou d'absence de l'un d'eux, la signature du vice-président remplacera la signature manquante.",
            "Les spécimens des signatures sont déposés auprès de la banque domiciliant les fonds.",
          ],
        },
        {
          numero: "Article 13",
          blocs: [
            "L'Association de Solidarité Familiale Soutra (A.SO.FA.SO) se réserve le droit de rejeter toute opération comptable ne figurant pas sur l'une des pièces retenues parmi les documents officiels (factures, reçus, papier entête etc.) comportant le sigle de l'association et le cachet des responsables autorisés.",
          ],
        },
        {
          numero: "Article 14",
          blocs: [
            "Les dépenses de l'association comprennent trois volets :",
            {
              liste: [
                "Les dépenses de fonctionnement : elles englobent l'ensemble des frais engagés pour le bon fonctionnement de l'association.",
                "Les dépenses d'assistance : c'est l'ensemble des frais engagés pour le contrat d'assurance et les dépenses à caractère humanitaire accordées aux membres et leur famille endeuillés.",
                "Les dépenses d'aides sociales : c'est l'ensemble des frais engagés pour des actions humanitaires en faveur des populations défavorisées.",
              ],
              ordonnee: true,
            },
          ],
        },
      ],
    },
    {
      numero: "Titre IV",
      libelle: "Discipline - Sanctions",
      articles: [
        {
          numero: "Article 15",
          blocs: [
            "Il est exigé des adhérents : le respect des statuts et règlement intérieur, la présence assidue aux réunions, le paiement régulier des cotisations annuelles.",
            "Le non-paiement des cotisations de plus de 03 mois entraîne l'exclusion de l'adhérent de l'association et la résiliation du contrat d'assurance obsèques/rapatriement.",
          ],
        },
        {
          numero: "Article 16",
          blocs: [
            "Les propos injurieux, les discussions politiques ou religieuses, les propos discourtois ou tendant à provoquer la discorde au sein de l'association, les discriminations régionalistes ou ethniques sont formellement interdites.",
          ],
        },
        {
          numero: "Article 17",
          blocs: [
            "Les membres défaillants sont passibles des sanctions ci-après :",
            {
              liste: [
                "Les avertissements donnés par l'Assemblée Générale",
                "Le blâme donné par l'Assemblée Générale",
                "La suspension du bénéfice de toute contribution, assistance et aide de l'association",
                "En cas de récidive, il sera procédé à la radiation pure et simple dudit membre sans recours possible contre l'association",
                "La démission ou décès d'un adhérent ne donne lieu à aucun remboursement de ses cotisations",
                "Tout retard injustifié à une réunion est passible du paiement d'une amende de 5,00 €",
                "Toute absence injustifiée est sanctionnée par le paiement de 10,00 €",
                "Poursuite judiciaire possible selon le degré de la faute commise.",
              ],
              ordonnee: true,
            },
          ],
        },
      ],
    },
    {
      numero: "Titre V",
      libelle: "Modification - Dissolution",
      articles: [
        {
          numero: "Article 18",
          blocs: [
            "Les modifications des statuts et règlements intérieurs de l'association ne sont possibles que par l'Assemblée Générale.",
            "Toute suggestion de nouvelles dispositions à faire figurer dans le règlement intérieur, doit faire l'objet d'une proposition écrite adressée au bureau exécutif en vue de son adoption en Assemblée Générale.",
          ],
        },
        {
          numero: "Article 19",
          blocs: [
            "La dissolution de l'association relève de la seule compétence de l'Assemblée Générale.",
            "À cet effet, l'Assemblée Générale ne délibérera valablement que si 2/3 des voix des membres sont réunies et après que toutes les voies de recours soient épuisées (sollicitation de la médiation des autorités politiques, des sympathisants, de l'Administration de tutelle, du service chargé de la solidarité et de l'économie solidaire de la localité, de la justice, des autorités religieuses et des notabilités).",
          ],
        },
        {
          numero: "Article 20",
          blocs: [
            "En cas de dissolution, les biens seront dévolus à une association caritative ou au service chargé de l'action sociale pour des actions de bienfaisance au profit des couches sociales défavorisées.",
          ],
        },
        {
          numero: "Article 21",
          blocs: ["Le présent règlement intérieur sera déposé conformément à la loi. Le dépôt sera renouvelé lors de toutes modifications."],
        },
      ],
    },
  ],
};

export const textesOfficiels: TexteOfficiel[] = [statuts, reglementInterieur];
