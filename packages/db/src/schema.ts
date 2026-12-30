/**
 * Schéma D1 (SQLite). Montants en centimes, dates en texte ISO (toujours fournies
 * par l'application, jamais par un défaut SQL, pour garantir un format comparable
 * partout).
 */
import { type AnySQLiteColumn, index, integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";

export const utilisateurs = sqliteTable(
  "utilisateurs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    email: text("email").notNull(),
    nom: text("nom").notNull(),
    role: text("role", {
      enum: ["Administrateur", "Tresorier", "Secretaire", "Comptable", "LectureSeule", "admin_web"],
    }).notNull(),
    actif: integer("actif", { mode: "boolean" }).notNull().default(true),
    // Authentification par authenticator (TOTP, type Google/Microsoft
    // Authenticator) : `totpSecret` est généré dès la première tentative de
    // connexion (QR code affiché) mais `totpActif` ne passe à true qu'une fois
    // le premier code confirmé — avant ça, le compte reste en configuration.
    totpSecret: text("totp_secret"),
    totpActif: integer("totp_actif", { mode: "boolean" }).notNull().default(false),
    tentativesConnexion: integer("tentatives_connexion").notNull().default(0),
    verrouConnexionJusqua: text("verrou_connexion_jusqua"),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [unique("uq_utilisateurs_email").on(t.email)]
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    utilisateurId: integer("utilisateur_id")
      .notNull()
      .references(() => utilisateurs.id),
    expireLe: text("expire_le").notNull(),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_sessions_utilisateur").on(t.utilisateurId)]
);

export const parametresAssociation = sqliteTable("parametres_association", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nomAssociation: text("nom_association").notNull().default("ASOFASO"),
  iban: text("iban"),
  bic: text("bic"),
  titulaireCompte: text("titulaire_compte"),
  numeroWero: text("numero_wero"),
  tarifFamille: integer("tarif_famille").notNull().default(1000),
  tarifIndividuel: integer("tarif_individuel").notNull().default(1000),
  // Âge minimum pour le palier standard, à titre indicatif/affichage (symétrique
  // à ageSeniorMin/Max ci-dessous) : le maximum du palier standard reste toujours
  // "ageSeniorMin - 1", calculé automatiquement, jamais stocké. Ne change rien au
  // calcul de fraisAdhesionSelonAge (packages/core), qui n'a pas de borne basse.
  ageStandardMin: integer("age_standard_min").notNull().default(18),
  fraisAdhesionStandard: integer("frais_adhesion_standard").notNull().default(12000),
  // Droits d'entrée "senior" (mise à jour 2026) : une personne seule âgée de
  // ageSeniorMin à ageSeniorMax ans inclus, à son adhésion, doit régler ce
  // montant au lieu du frais d'adhésion standard (section Nouveau compte).
  fraisAdhesionSenior: integer("frais_adhesion_senior").notNull().default(80000),
  ageSeniorMin: integer("age_senior_min").notNull().default(65),
  ageSeniorMax: integer("age_senior_max").notNull().default(74),
  jourLimite: integer("jour_limite").notNull().default(10),
  debutSuivi: text("debut_suivi").notNull().default("2024-01-01"),
  ageLimiteFamille: integer("age_limite_famille").notNull().default(65),
  delaiMinRelanceJours: integer("delai_min_relance_jours").notNull().default(14),
  seuilNiveau1: integer("seuil_niveau1").notNull().default(1),
  seuilNiveau2: integer("seuil_niveau2").notNull().default(2),
  seuilNiveau3: integer("seuil_niveau3").notNull().default(4),
  seuilNiveau4: integer("seuil_niveau4").notNull().default(6),
  modeleRelanceNiveau1: text("modele_relance_niveau1"),
  modeleRelanceNiveau2: text("modele_relance_niveau2"),
  modeleRelanceNiveau3: text("modele_relance_niveau3"),
  modeleRelanceNiveau4: text("modele_relance_niveau4"),
  envoiAutomatique: integer("envoi_automatique", { mode: "boolean" }).notNull().default(false),
  signatureTresorier: text("signature_tresorier"),
  // Rapprochement bancaire (section 5.5) : réglage présent mais désactivé par
  // défaut — aucune écriture automatique tant que l'Administrateur ne l'active
  // pas explicitement depuis l'écran Paramètres.
  validationAutoReleveActive: integer("validation_auto_releve_active", { mode: "boolean" }).notNull().default(false),
  seuilValidationAutoReleve: integer("seuil_validation_auto_releve").notNull().default(90),
  // Déclaration de paiement par le membre (section 5.6 bis) : garde-fous.
  // Le plafond compte des MOIS déclarés (pas des soumissions) : 36 permet de
  // payer jusqu'à 3 ans d'avance en une fois sans bloquer un usage légitime.
  plafondDeclarationsParJour: integer("plafond_declarations_par_jour").notNull().default(36),
  delaiAlerteDeclarationJours: integer("delai_alerte_declaration_jours").notNull().default(3),
  // Reçu annuel de cotisations (envoyé aux comptes à jour à la date configurée
  // ci-dessous) : `derniereAnneeRecusAnnuelsGeneres` empêche le cron quotidien
  // de régénérer la volée chaque jour une fois l'échéance de l'année passée.
  recusAnnuelsActif: integer("recus_annuels_actif", { mode: "boolean" }).notNull().default(true),
  recusAnnuelsMois: integer("recus_annuels_mois").notNull().default(12),
  recusAnnuelsJour: integer("recus_annuels_jour").notNull().default(5),
  derniereAnneeRecusAnnuelsGeneres: integer("derniere_annee_recus_annuels_generes"),
  // Connexion du personnel par authenticator (TOTP) — interrupteur global pour
  // pouvoir désactiver temporairement l'exigence du code sans toucher au code
  // ni perdre la configuration déjà faite par chacun (totpSecret/totpActif
  // restent intacts : une réactivation retombe directement sur l'écran code,
  // jamais sur un nouveau QR). Désactivé = connexion sur le seul e-mail, sans
  // aucune vérification tant qu'aucun vrai envoi d'e-mail n'est branché.
  connexionTotpActif: integer("connexion_totp_actif", { mode: "boolean" }).notNull().default(false),
  modifieLe: text("modifie_le").notNull(),
  modifiePar: integer("modifie_par").references(() => utilisateurs.id),
});

export const tarifsHistorique = sqliteTable(
  "tarifs_historique",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    periodeDebut: text("periode_debut").notNull(),
    periodeFin: text("periode_fin"),
    tarifFamille: integer("tarif_famille").notNull(),
    tarifIndividuel: integer("tarif_individuel").notNull(),
    modifiePar: integer("modifie_par").references(() => utilisateurs.id),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_tarifs_historique_periode").on(t.periodeDebut)]
);

export const journalAudit = sqliteTable(
  "journal_audit",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    utilisateurId: integer("utilisateur_id").references(() => utilisateurs.id),
    action: text("action").notNull(),
    cible: text("cible"),
    details: text("details"),
    date: text("date").notNull(),
  },
  (t) => [index("idx_journal_audit_date").on(t.date)]
);

/** Préférences d'affichage (section 5.12.2) : mémorisées par utilisateur. */
export const preferencesAffichage = sqliteTable("preferences_affichage", {
  utilisateurId: integer("utilisateur_id")
    .primaryKey()
    .references(() => utilisateurs.id),
  theme: text("theme", { enum: ["clair", "sombre", "auto"] }).notNull().default("auto"),
  tailleTexte: text("taille_texte", { enum: ["petite", "normale", "grande"] }).notNull().default("normale"),
  contraste: integer("contraste", { mode: "boolean" }).notNull().default(false),
  modifieLe: text("modifie_le").notNull(),
});

/**
 * Jalon M1 : comptes, personnes, paiements — reconstruits depuis les deux classeurs
 * réels (COTISATION ASOFASO.xlsx, LISTING ADHERENTS ASOFASO.xlsx) par le pipeline
 * d'import (scripts/import).
 */
export const comptes = sqliteTable(
  "comptes",
  {
    numero: integer("numero").primaryKey(),
    nomPayeur: text("nom_payeur").notNull(),
    prenomsPayeur: text("prenoms_payeur").notNull(),
    formule: text("formule", { enum: ["Famille", "Individuel"] }).notNull(),
    statut: text("statut", { enum: ["Actif", "Abandon", "Décédé", "Exclu"] }).notNull().default("Actif"),
    debutCotisation: text("debut_cotisation").notNull(),
    finCotisation: text("fin_cotisation"),
    fraisAdhesionDus: integer("frais_adhesion_dus").notNull().default(12000),
    // Import historique 2017-2027 (v2) : un N° provisoire (100001-100027) identifie
    // un compte retrouvé dans les cotisations mais sans N° adhérent réel connu.
    // `numero` reste la clé primaire référencée partout (FK en onUpdate cascade,
    // voir plus bas) : le renuméroter plus tard propage automatiquement, sans
    // avoir besoin d'un id technique séparé.
    numeroProvisoire: integer("numero_provisoire", { mode: "boolean" }).notNull().default(false),
    // `debutCotisation` sert de date d'adhésion. Quand elle n'est ni une date
    // explicite (note "Adhésion ...") ni la DATE ENTRÉE du listing mais déduite
    // du premier paiement trouvé, ce indicateur le signale (section 5.1 du
    // prompt d'import v2).
    dateAdhesionDeduite: integer("date_adhesion_deduite", { mode: "boolean" }).notNull().default(false),
    // DATE ENTRÉE du classeur LISTING, conservée à part : diverge souvent de la
    // date d'adhésion réelle (ex. fondateurs enregistrés en 12/2017 mais payant
    // dès 10/2017) — jamais utilisée pour corriger `debutCotisation`.
    dateEntreeRegistre: text("date_entree_registre"),
    // Origine du compte, pour distinguer un import historique d'une création
    // manuelle depuis l'application (nul pour cette dernière).
    source: text("source"),
    // Dernier niveau de relance notifié (résumé quotidien, jalon M8) : permet de
    // détecter un passage à un niveau supérieur sans notifier à chaque exécution.
    dernierNiveauNotifie: integer("dernier_niveau_notifie").notNull().default(0),
    telephone: text("telephone"),
    telephone2: text("telephone2"),
    telephone3: text("telephone3"),
    telephone4: text("telephone4"),
    email: text("email"),
    canalPrefere: text("canal_prefere", { enum: ["WhatsApp", "E-mail", "SMS", "Telephone"] }),
    consentementService: integer("consentement_service", { mode: "boolean" }).notNull().default(true),
    consentementAnnonces: integer("consentement_annonces", { mode: "boolean" }).notNull().default(false),
    remarque: text("remarque"),
    // Espace adhérent (connexion par N° de compte + mot de passe, jalon M11 révisé) :
    // mot de passe haché (PBKDF2, voir lib/crypto.ts), jamais stocké en clair.
    // Verrouillage temporaire après plusieurs échecs, comme pour les codes du personnel.
    motDePasseHache: text("mot_de_passe_hache"),
    tentativesConnexionMembre: integer("tentatives_connexion_membre").notNull().default(0),
    verrouMembreJusqua: text("verrou_membre_jusqua"),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_comptes_statut").on(t.statut), index("idx_comptes_formule").on(t.formule)]
);

export const personnes = sqliteTable(
  "personnes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    compteNumero: integer("compte_numero")
      .notNull()
      .references(() => comptes.numero, { onUpdate: "cascade" }),
    role: text("role", { enum: ["Titulaire", "Personne à charge"] }).notNull(),
    sexe: text("sexe"),
    nom: text("nom").notNull(),
    prenom: text("prenom").notNull(),
    dateEntree: text("date_entree"),
    dateNaissance: text("date_naissance"),
    pays: text("pays"),
    dateDeces: text("date_deces"),
    obsequesRapatriement: text("obseques_rapatriement"),
    // Lien avec le titulaire, pour une "Personne à charge" (nul tant que non
    // renseigné) : distingue un enfant (seul concerné par la règle des 21 ans
    // ci-dessous) d'un conjoint ou d'un parent à charge, eux aussi possibles
    // sur un compte Famille mais jamais visés par cette règle.
    lienParente: text("lien_parente", { enum: ["Enfant", "Conjoint", "Parent", "Autre"] }),
    // Éligibilité des personnes à charge à 21 ans (règle ajoutée après coup,
    // hors cahier des charges initial) : badge + alertes automatiques
    // (6 mois, 3 mois, puis « non éligible » à 21 ans tout juste), décision
    // de l'administration ensuite (sursis une seule fois, régularisation ou
    // exclusion). Ne s'applique qu'aux rôles "Personne à charge".
    statutEligibiliteDependant: text("statut_eligibilite_dependant", {
      enum: ["Eligible", "NonEligible", "SursisAccorde", "Regularisee", "Exclue"],
    })
      .notNull()
      .default("Eligible"),
    sursisJusquau: text("sursis_jusquau"),
    sursisUtilise: integer("sursis_utilise", { mode: "boolean" }).notNull().default(false),
    derniereAlerteEligibilite: text("derniere_alerte_eligibilite", {
      enum: ["Aucune", "Alerte6Mois", "Alerte3Mois", "NonEligible"],
    })
      .notNull()
      .default("Aucune"),
    // Âge limite famille (règle ajoutée après coup, hors cahier des charges
    // initial) : même principe que `derniereAlerteEligibilite` ci-dessus,
    // mais pour la règle des 65 ans (titulaire/conjoint d'un compte Famille,
    // voir packages/core/src/ageLimiteFamille.ts) — jamais le même champ, les
    // deux règles ne doivent jamais se mélanger.
    derniereAlerteAgeLimiteFamille: text("derniere_alerte_age_limite_famille", {
      enum: ["Aucune", "Alerte6Mois", "Alerte3Mois", "AgeAtteint"],
    })
      .notNull()
      .default("Aucune"),
  },
  (t) => [index("idx_personnes_compte").on(t.compteNumero)]
);

/** Remise en banque (section 5.13) : dépôt des espèces encaissées. */
export const remisesBanque = sqliteTable("remises_banque", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(),
  montant: integer("montant").notNull(),
  totalPaiements: integer("total_paiements").notNull(),
  ecartMotif: text("ecart_motif"),
  deposePar: integer("depose_par").references(() => utilisateurs.id),
  note: text("note"),
  creeLe: text("cree_le").notNull(),
});

export const paiements = sqliteTable(
  "paiements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    compteNumero: integer("compte_numero")
      .notNull()
      .references(() => comptes.numero, { onUpdate: "cascade" }),
    datePaiement: text("date_paiement"),
    type: text("type", { enum: ["Cotisation", "Adhesion", "Autre"] }).notNull(),
    moisConcerne: text("mois_concerne"),
    montant: integer("montant").notNull(),
    mode: text("mode", { enum: ["Especes", "Virement", "Wero", "Cheque", "Carte", "Autre", "Inconnu"] }).notNull(),
    note: text("note"),
    origine: text("origine", {
      enum: ["saisie", "import", "en_ligne", "releve_bancaire", "declare_membre"],
    }).notNull(),
    statut: text("statut", {
      enum: ["en_attente_validation", "valide", "refuse", "annule"],
    })
      .notNull()
      .default("valide"),
    motifAnnulation: text("motif_annulation"),
    // Distingue, pour un paiement annulé, si l'argent n'a en réalité jamais été
    // reçu (erreur de saisie, doublon, déclaration validée par erreur...) ou
    // s'il a bien été reçu puis rendu à l'adhérent — l'appli ne gère aucun
    // virement sortant, `dateRemboursement` n'est qu'une trace informative.
    typeAnnulation: text("type_annulation", { enum: ["ErreurSaisie", "Rembourse"] }),
    dateRemboursement: text("date_remboursement"),
    // Paiement d'avance sur une période future (ex. feuille 2027 payée en 2026) :
    // reste un paiement "validé" normal, ce drapeau est uniquement informatif.
    anticipe: integer("anticipe", { mode: "boolean" }).notNull().default(false),
    saisiPar: integer("saisi_par").references(() => utilisateurs.id),
    validePar: integer("valide_par").references(() => utilisateurs.id),
    remiseId: integer("remise_id").references(() => remisesBanque.id),
    // Rapprochement bancaire (section 5.5) : renseigné quand ce paiement a été
    // créé à partir d'une ligne de relevé importée (origine "releve_bancaire").
    releveLigneId: integer("releve_ligne_id").references(() => relevesLignes.id),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [
    index("idx_paiements_compte").on(t.compteNumero),
    index("idx_paiements_mois").on(t.moisConcerne),
    index("idx_paiements_statut").on(t.statut),
    index("idx_paiements_remise").on(t.remiseId),
  ]
);

/**
 * Trésorerie de l'association (dépenses et recettes annuelles, hors
 * cotisations des adhérents déjà suivies par `paiements`) : import historique
 * 2017-2026 depuis DEPENSES ASOFASO.xlsx (tenu à la main par le trésorier),
 * chiffres figés tels quels — jamais recalculés depuis `paiements` (les deux
 * comptabilités divergent légèrement, volontairement non réconciliées). Le
 * solde n'est jamais stocké : `solde(année) = Σ recettes − Σ dépenses`
 * cumulé depuis l'origine, le report à l'année suivante n'est donc qu'un
 * solde à une date antérieure — jamais une ligne séparée.
 */
export const mouvementsTresorerie = sqliteTable(
  "mouvements_tresorerie",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    date: text("date").notNull(),
    type: text("type", { enum: ["Recette", "Depense"] }).notNull(),
    libelle: text("libelle").notNull(),
    montant: integer("montant").notNull(),
    note: text("note"),
    // Distingue les lignes importées de DEPENSES ASOFASO.xlsx (figées,
    // historique du trésorier) des lignes ajoutées depuis l'application.
    source: text("source"),
    creePar: integer("cree_par").references(() => utilisateurs.id),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_mouvements_tresorerie_date").on(t.date)]
);

/**
 * Historique d'événements par compte (import historique 2017-2027, v2) :
 * adhésion, abandon, exclusion, décès, changement de formule, changement de
 * titulaire, ré-adhésion probable... Chaque ligne garde une référence à sa
 * source (feuille/cellule Excel) quand elle vient de l'import. Ne remplace pas
 * `journal_audit` (actions utilisateur) : ceci est la chronologie métier du
 * compte lui-même.
 */
export const historiqueCompte = sqliteTable(
  "historique_compte",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    compteNumero: integer("compte_numero")
      .notNull()
      .references(() => comptes.numero, { onUpdate: "cascade" }),
    typeEvenement: text("type_evenement", {
      enum: [
        "Adhesion",
        "Abandon",
        "Exclusion",
        "Deces",
        "ChangementFormule",
        "ChangementTitulaire",
        "ReadhesionProbable",
        "Note",
      ],
    }).notNull(),
    date: text("date"),
    description: text("description").notNull(),
    source: text("source"),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_historique_compte_compte").on(t.compteNumero)]
);

/**
 * Mois marqués `X` dans les feuilles de cotisation (import historique
 * 2017-2027, v2) : mois où le compte est resté sur la feuille sans payer,
 * conservé à titre informatif — ne crée jamais de dette (l'app calcule le
 * retard uniquement sur les mois dus depuis `debutCotisation`/`finCotisation`).
 */
export const moisNonRegles = sqliteTable(
  "mois_non_regles",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    compteNumero: integer("compte_numero")
      .notNull()
      .references(() => comptes.numero, { onUpdate: "cascade" }),
    periode: text("periode").notNull(),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [
    index("idx_mois_non_regles_compte").on(t.compteNumero),
    unique("uq_mois_non_regles_compte_periode").on(t.compteNumero, t.periode),
  ]
);

/**
 * Résultats du test de charge (jalon M10) : exécuté par `scripts/charge`
 * (jamais sur les données réelles — jeu simulé dans une base SQLite séparée),
 * et appliqué ici via un fichier SQL généré, comme `scripts/import`. Une ligne
 * par exécution ; l'écran Diagnostics affiche la plus récente.
 */
export const diagnosticsRapports = sqliteTable("diagnostics_rapports", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nbComptes: integer("nb_comptes").notNull(),
  nbPaiements: integer("nb_paiements").notNull(),
  resultatsJson: text("resultats_json").notNull(),
  creeLe: text("cree_le").notNull(),
});

/**
 * Assemblées (jalon M13, Phase 2, domaine "assemblees" — Administrateur et
 * Secrétaire en écriture, Trésorier et Lecture seule en lecture, Comptable
 * sans accès, section 3).
 */
export const assemblees = sqliteTable("assemblees", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  titre: text("titre").notNull(),
  date: text("date").notNull(),
  lieu: text("lieu"),
  statut: text("statut", { enum: ["Planifiée", "Tenue", "Annulée"] }).notNull().default("Planifiée"),
  compteRendu: text("compte_rendu"),
  creePar: integer("cree_par").references(() => utilisateurs.id),
  creeLe: text("cree_le").notNull(),
  modifieLe: text("modifie_le"),
});

export const assembleesOrdreDuJour = sqliteTable(
  "assemblees_ordre_du_jour",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    assembleeId: integer("assemblee_id")
      .notNull()
      .references(() => assemblees.id),
    ordre: integer("ordre").notNull(),
    texte: text("texte").notNull(),
  },
  (t) => [index("idx_assemblees_odj_assemblee").on(t.assembleeId)]
);

export const assembleesPresences = sqliteTable(
  "assemblees_presences",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    assembleeId: integer("assemblee_id")
      .notNull()
      .references(() => assemblees.id),
    nom: text("nom").notNull(),
    compteNumero: integer("compte_numero").references(() => comptes.numero, { onUpdate: "cascade" }),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_assemblees_presences_assemblee").on(t.assembleeId)]
);

/**
 * Cagnottes de solidarité (jalon M14, Phase 2, domaine "cagnottes" —
 * Administrateur et Trésorier en écriture, Secrétaire et Comptable en lecture,
 * Lecture seule sans aucun accès, section 3). Lien optionnel vers un dossier de
 * décès ; les contributions sont toujours saisies manuellement après
 * encaissement réel (espèces, virement…), jamais de paiement en ligne.
 */
export const cagnottes = sqliteTable("cagnottes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  titre: text("titre").notNull(),
  description: text("description"),
  objectif: integer("objectif"),
  statut: text("statut", { enum: ["Ouverte", "Clôturée"] }).notNull().default("Ouverte"),
  dossierDecesId: integer("dossier_deces_id").references(() => dossiersDeces.id),
  creePar: integer("cree_par").references(() => utilisateurs.id),
  creeLe: text("cree_le").notNull(),
  modifieLe: text("modifie_le"),
});

export const cagnottesContributions = sqliteTable(
  "cagnottes_contributions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    cagnotteId: integer("cagnotte_id")
      .notNull()
      .references(() => cagnottes.id),
    nom: text("nom").notNull(),
    compteNumero: integer("compte_numero").references(() => comptes.numero, { onUpdate: "cascade" }),
    montant: integer("montant").notNull(),
    mode: text("mode", { enum: ["Especes", "Virement", "Wero", "Cheque", "Carte", "Autre"] }).notNull(),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_cagnottes_contributions_cagnotte").on(t.cagnotteId)]
);

/**
 * Dossiers de décès (jalon M12, Phase 2, domaine "dossiers_deces" — Administrateur
 * et Secrétaire uniquement, section 3). Un dossier par personne décédée ; son
 * statut est indépendant de celui du compte lié — clôturer le dossier ne
 * clôture jamais le compte automatiquement (action séparée et volontaire).
 */
export const dossiersDeces = sqliteTable(
  "dossiers_deces",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    personneId: integer("personne_id")
      .notNull()
      .references(() => personnes.id),
    compteNumero: integer("compte_numero")
      .notNull()
      .references(() => comptes.numero, { onUpdate: "cascade" }),
    statut: text("statut", { enum: ["Ouvert", "En cours", "Clôturé"] }).notNull().default("Ouvert"),
    obseques: text("obseques"),
    creePar: integer("cree_par").references(() => utilisateurs.id),
    creeLe: text("cree_le").notNull(),
    modifieLe: text("modifie_le"),
  },
  (t) => [unique("uq_dossiers_deces_personne").on(t.personneId), index("idx_dossiers_deces_compte").on(t.compteNumero)]
);

export const dossiersDecesNotes = sqliteTable(
  "dossiers_deces_notes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    dossierId: integer("dossier_id")
      .notNull()
      .references(() => dossiersDeces.id),
    texte: text("texte").notNull(),
    auteurId: integer("auteur_id").references(() => utilisateurs.id),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_dossiers_deces_notes_dossier").on(t.dossierId)]
);

/**
 * Espace adhérent (jalon M11, Phase 2) : authentification séparée de celle du
 * personnel — lien à usage unique envoyé par e-mail, rattaché à un compte
 * (`comptes.numero`), jamais à un `utilisateurs` (personnel). Mêmes principes
 * que `codes_connexion`/`sessions` : jeton haché, expiration courte, anti-énumération.
 */
export const codesConnexionMembre = sqliteTable(
  "codes_connexion_membre",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    compteNumero: integer("compte_numero")
      .notNull()
      .references(() => comptes.numero, { onUpdate: "cascade" }),
    jetonHache: text("jeton_hache").notNull(),
    expireLe: text("expire_le").notNull(),
    utilise: integer("utilise", { mode: "boolean" }).notNull().default(false),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_codes_connexion_membre_compte").on(t.compteNumero), index("idx_codes_connexion_membre_jeton").on(t.jetonHache)]
);

export const sessionsMembre = sqliteTable(
  "sessions_membre",
  {
    id: text("id").primaryKey(),
    compteNumero: integer("compte_numero")
      .notNull()
      .references(() => comptes.numero, { onUpdate: "cascade" }),
    expireLe: text("expire_le").notNull(),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_sessions_membre_compte").on(t.compteNumero)]
);

/**
 * Notifications (jalon M8) : un centre de notifications personnel (cloche),
 * interrogé par le navigateur toutes les 30-60 s — pas de flux permanent.
 * Les 6 catégories sont fixées par le cahier des charges ; l'éligibilité par
 * rôle est gérée côté code (apps/api/src/lib/notifications.ts), pas en base.
 */
export const notifications = sqliteTable(
  "notifications",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    utilisateurId: integer("utilisateur_id")
      .notNull()
      .references(() => utilisateurs.id),
    categorie: text("categorie", {
      enum: ["resume_quotidien", "paiement_recu", "espece_agee", "compte_relancer", "import_termine", "ecart_remise", "dependant_eligibilite", "demande_personne", "declaration_paiement", "demande_coordonnees", "demande_adhesion", "age_limite_famille", "recus_annuels", "document_recu"],
    }).notNull(),
    titre: text("titre").notNull(),
    message: text("message"),
    lien: text("lien"),
    lu: integer("lu", { mode: "boolean" }).notNull().default(false),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_notifications_utilisateur_lu").on(t.utilisateurId, t.lu), index("idx_notifications_cree_le").on(t.creeLe)]
);

/** Préférences de notification par catégorie et par canal (jalon M8). */
export const preferencesNotification = sqliteTable(
  "preferences_notification",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    utilisateurId: integer("utilisateur_id")
      .notNull()
      .references(() => utilisateurs.id),
    categorie: text("categorie", {
      enum: ["resume_quotidien", "paiement_recu", "espece_agee", "compte_relancer", "import_termine", "ecart_remise", "dependant_eligibilite", "demande_personne", "declaration_paiement", "demande_coordonnees", "demande_adhesion", "age_limite_famille", "recus_annuels", "document_recu"],
    }).notNull(),
    dansApp: integer("dans_app", { mode: "boolean" }).notNull().default(true),
    push: integer("push", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [unique("uq_preferences_notification_utilisateur_categorie").on(t.utilisateurId, t.categorie)]
);

/**
 * Reçus PDF (section 5.4/6, jalon M7) : un reçu par paiement validé, généré
 * automatiquement à la saisie (et à la demande pour les paiements plus anciens
 * qui n'en avaient pas encore). Un paiement annulé n'efface jamais son reçu :
 * un avoir distinct (type "Avoir") est émis et référence le reçu d'origine via
 * `recuOrigineId`. Numérotation séquentielle annuelle (unique par `annee`+`sequence`).
 *
 * "RecuAnnuel" (reçu récapitulatif des cotisations de l'année, un par compte et
 * par année) ne se rattache à aucun paiement précis : `paiementId` est alors
 * `null`, et `montant`/`periodeLibelle` couvrent l'année entière.
 */
export const recus = sqliteTable(
  "recus",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    numero: text("numero").notNull(),
    annee: integer("annee").notNull(),
    sequence: integer("sequence").notNull(),
    type: text("type", { enum: ["Recu", "Avoir", "RecuAnnuel"] }).notNull().default("Recu"),
    paiementId: integer("paiement_id").references(() => paiements.id),
    compteNumero: integer("compte_numero")
      .notNull()
      .references(() => comptes.numero, { onUpdate: "cascade" }),
    recuOrigineId: integer("recu_origine_id").references((): AnySQLiteColumn => recus.id),
    montant: integer("montant").notNull(),
    periodeLibelle: text("periode_libelle"),
    cheminR2: text("chemin_r2").notNull(),
    genereLe: text("genere_le").notNull(),
    generePar: integer("genere_par").references(() => utilisateurs.id),
  },
  (t) => [
    unique("uq_recus_numero").on(t.numero),
    unique("uq_recus_annee_sequence").on(t.annee, t.sequence),
    index("idx_recus_paiement").on(t.paiementId),
    index("idx_recus_compte").on(t.compteNumero),
  ]
);

/**
 * Demandes d'ajout de personnes (jalon M16, Phase 2, domaine "demandes_personnes" —
 * Administrateur, Trésorier et Secrétaire uniquement, section 3). Un adhérent en
 * formule "Famille" propose un membre de sa famille depuis son espace ; la ligne
 * `personnes` n'est créée qu'à la validation (jamais automatiquement). Un refus
 * n'empêche pas une nouvelle demande ultérieure (pas de déduplication).
 */
export const demandesPersonnes = sqliteTable(
  "demandes_personnes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    compteNumero: integer("compte_numero")
      .notNull()
      .references(() => comptes.numero, { onUpdate: "cascade" }),
    nom: text("nom").notNull(),
    prenom: text("prenom").notNull(),
    sexe: text("sexe"),
    dateNaissance: text("date_naissance"),
    pays: text("pays"),
    lienParente: text("lien_parente", { enum: ["Enfant", "Conjoint", "Parent", "Autre"] }),
    documentCheminR2: text("document_chemin_r2"),
    documentNomOriginal: text("document_nom_original"),
    statut: text("statut", { enum: ["EnAttente", "Validee", "Refusee"] }).notNull().default("EnAttente"),
    motifRefus: text("motif_refus"),
    dateEntreeValidee: text("date_entree_validee"),
    creeLe: text("cree_le").notNull(),
    traiteLe: text("traite_le"),
    traiteParUtilisateurId: integer("traite_par_utilisateur_id").references(() => utilisateurs.id),
  },
  (t) => [index("idx_demandes_personnes_compte").on(t.compteNumero)]
);

/**
 * Document demandé par le personnel à un adhérent précis (ex. pièce
 * d'identité, attestation de domicile) : visible dans son espace adhérent
 * ("Demandes de l'administration"), qui peut l'envoyer (ou le remplacer une
 * fois déjà reçu — `statut` ne redescend jamais à "EnAttente" après l'envoi).
 */
export const demandesDocuments = sqliteTable(
  "demandes_documents",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    compteNumero: integer("compte_numero")
      .notNull()
      .references(() => comptes.numero, { onUpdate: "cascade" }),
    libelle: text("libelle").notNull(),
    note: text("note"),
    // "Recu" = fichier envoyé par l'adhérent, en attente de décision du
    // personnel ; "Validee"/"Refusee" sont les décisions (un refus exige un
    // motif et renvoie l'adhérent à "Recu" dès qu'il renvoie un nouveau fichier).
    statut: text("statut", { enum: ["EnAttente", "Recu", "Validee", "Refusee"] }).notNull().default("EnAttente"),
    documentCheminR2: text("document_chemin_r2"),
    documentNomOriginal: text("document_nom_original"),
    documentTypeMime: text("document_type_mime"),
    documentTailleOctets: integer("document_taille_octets"),
    motifRefus: text("motif_refus"),
    demandeParUtilisateurId: integer("demande_par_utilisateur_id").references(() => utilisateurs.id),
    demandeLe: text("demande_le").notNull(),
    recuLe: text("recu_le"),
    traiteLe: text("traite_le"),
    traiteParUtilisateurId: integer("traite_par_utilisateur_id").references(() => utilisateurs.id),
  },
  (t) => [index("idx_demandes_documents_compte").on(t.compteNumero)]
);

/**
 * Demande de modification des coordonnées par l'adhérent (section 5.6) :
 * soumise à validation du trésorier/administrateur avant d'être appliquée au
 * compte — jamais une mise à jour directe depuis l'espace adhérent.
 */
export const demandesCoordonnees = sqliteTable(
  "demandes_coordonnees",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    compteNumero: integer("compte_numero")
      .notNull()
      .references(() => comptes.numero, { onUpdate: "cascade" }),
    telephone: text("telephone"),
    telephone2: text("telephone2"),
    telephone3: text("telephone3"),
    telephone4: text("telephone4"),
    email: text("email"),
    statut: text("statut", { enum: ["EnAttente", "Validee", "Refusee"] }).notNull().default("EnAttente"),
    motifRefus: text("motif_refus"),
    creeLe: text("cree_le").notNull(),
    traiteLe: text("traite_le"),
    traiteParUtilisateurId: integer("traite_par_utilisateur_id").references(() => utilisateurs.id),
  },
  (t) => [index("idx_demandes_coordonnees_compte").on(t.compteNumero)]
);

/** Journal des relances (section 5.2) : une ligne par relance manuelle consignée. */
export const relances = sqliteTable(
  "relances",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    date: text("date").notNull(),
    compteNumero: integer("compte_numero")
      .notNull()
      .references(() => comptes.numero, { onUpdate: "cascade" }),
    niveau: integer("niveau").notNull(),
    canal: text("canal", { enum: ["WhatsApp", "E-mail", "SMS", "Telephone"] }).notNull(),
    message: text("message").notNull(),
    resultat: text("resultat", { enum: ["envoye", "echec", "repondu"] }).notNull(),
    commentaire: text("commentaire"),
    creePar: integer("cree_par").references(() => utilisateurs.id),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_relances_compte").on(t.compteNumero), index("idx_relances_date").on(t.date)]
);

/**
 * Messages groupés / annonces (section 5.3) : envoi immédiat uniquement pour
 * cette première version (pas d'envoi planifié). `filtreResume` garde une
 * trace lisible de l'audience visée pour l'historique, même si les comptes
 * changent ensuite. `nbExclus` ne compte que les exclusions du canal e-mail
 * (consentement ou e-mail manquant) : le canal « dans l'app » n'exclut personne.
 */
export const annonces = sqliteTable(
  "annonces",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    titre: text("titre").notNull(),
    message: text("message").notNull(),
    canalEmail: integer("canal_email", { mode: "boolean" }).notNull().default(false),
    canalApp: integer("canal_app", { mode: "boolean" }).notNull().default(false),
    filtreType: text("filtre_type", { enum: ["Tous", "Formule", "Pays", "NiveauPaiement", "Manuel"] }).notNull(),
    filtreResume: text("filtre_resume"),
    nbDestinataires: integer("nb_destinataires").notNull().default(0),
    nbExclus: integer("nb_exclus").notNull().default(0),
    // Pièce jointe facultative (section 5.3) : un seul fichier par annonce,
    // stocké dans le bucket R2 "DOCUMENTS" (même bucket que les documents
    // déposés par les adhérents, cf. demandesPersonnes).
    pieceJointeCheminR2: text("piece_jointe_chemin_r2"),
    pieceJointeNomFichier: text("piece_jointe_nom_fichier"),
    pieceJointeTypeMime: text("piece_jointe_type_mime"),
    pieceJointeTailleOctets: integer("piece_jointe_taille_octets"),
    creePar: integer("cree_par").references(() => utilisateurs.id),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_annonces_cree_le").on(t.creeLe)]
);

/** Journal par destinataire et par canal (section 5.3) : un envoi e-mail réussi/échoué, ou une entrée dans l'app. */
export const annoncesDestinataires = sqliteTable(
  "annonces_destinataires",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    annonceId: integer("annonce_id")
      .notNull()
      .references(() => annonces.id),
    compteNumero: integer("compte_numero")
      .notNull()
      .references(() => comptes.numero, { onUpdate: "cascade" }),
    canal: text("canal", { enum: ["Email", "DansApp"] }).notNull(),
    statut: text("statut", { enum: ["Envoye", "Echec"] }).notNull().default("Envoye"),
    lu: integer("lu", { mode: "boolean" }).notNull().default(false),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [
    index("idx_annonces_destinataires_annonce").on(t.annonceId),
    index("idx_annonces_destinataires_compte_canal").on(t.compteNumero, t.canal),
  ]
);

/**
 * Import de relevés bancaires et rapprochement (section 5.5) : un import =
 * un fichier déposé (CSV pour cette première version). `nbDoublons` compte
 * les lignes déjà vues lors d'un import précédent (même empreinte), jamais
 * réinsérées.
 */
export const relevesBancaires = sqliteTable("releves_bancaires", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nomFichier: text("nom_fichier").notNull(),
  nbLignes: integer("nb_lignes").notNull().default(0),
  nbDoublons: integer("nb_doublons").notNull().default(0),
  nbRapprocheesAuto: integer("nb_rapprochees_auto").notNull().default(0),
  importePar: integer("importe_par").references(() => utilisateurs.id),
  creeLe: text("cree_le").notNull(),
});

/**
 * Une ligne par écriture du relevé. `empreinte` (date+montant+libellé) sert à
 * la détection de doublons entre imports. Les montants négatifs (débits,
 * dépenses de l'association) sont hors périmètre du rapprochement cotisations.
 */
export const relevesLignes = sqliteTable(
  "releves_lignes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    releveId: integer("releve_id")
      .notNull()
      .references(() => relevesBancaires.id),
    date: text("date").notNull(),
    libelle: text("libelle").notNull(),
    montant: integer("montant").notNull(),
    empreinte: text("empreinte").notNull(),
    statut: text("statut", { enum: ["NonRapprochee", "Rapprochee", "HorsPerimetre", "Ignoree"] })
      .notNull()
      .default("NonRapprochee"),
    compteSuggereNumero: integer("compte_suggere_numero").references(() => comptes.numero, { onUpdate: "cascade" }),
    scoreSuggestion: integer("score_suggestion").notNull().default(0),
    // true si l'IA (Cloudflare Workers AI, voir lib/releveRapprochement.ts) a
    // contribué à cette suggestion — jamais seule : uniquement en renfort d'un
    // score déterministe faible, ou pour proposer un candidat quand le moteur
    // par points n'en avait trouvé aucun. Permet d'afficher un badge distinct
    // au personnel, qui doit rester libre de valider ou corriger.
    suggestionIa: integer("suggestion_ia", { mode: "boolean" }).notNull().default(false),
    // Mode de paiement repris d'une colonne "Mode de paiement" du fichier
    // importé, quand l'association en a ajouté une elle-même (jamais présente
    // dans un export bancaire brut) — préremplit le mode au rapprochement
    // manuel, ou l'utilise tel quel lors d'un rapprochement automatique.
    modeSuggere: text("mode_suggere", { enum: ["Virement", "Wero", "Cheque", "Carte", "Autre"] }),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [
    index("idx_releves_lignes_releve").on(t.releveId),
    index("idx_releves_lignes_empreinte").on(t.empreinte),
    index("idx_releves_lignes_statut").on(t.statut),
  ]
);

/**
 * Contenu public du site vitrine ASOFASO (refonte site.md), géré par le rôle
 * admin_web : membres du bureau affichés sur la page "Nos dirigeants".
 */
export const dirigeants = sqliteTable(
  "dirigeants",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    nom: text("nom").notNull(),
    prenom: text("prenom").notNull(),
    fonction: text("fonction").notNull(),
    ordreAffichage: integer("ordre_affichage").notNull().default(0),
    photoCheminR2: text("photo_chemin_r2"),
    actif: integer("actif", { mode: "boolean" }).notNull().default(true),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_dirigeants_ordre").on(t.ordreAffichage)]
);

/** Missions de l'association affichées sur la page "Nos missions". */
export const missions = sqliteTable(
  "missions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    titre: text("titre").notNull(),
    description: text("description").notNull(),
    ordreAffichage: integer("ordre_affichage").notNull().default(0),
    actif: integer("actif", { mode: "boolean" }).notNull().default(true),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_missions_ordre").on(t.ordreAffichage)]
);

/** Actions et réalisations affichées sur la page "Nos actions et réalisations". */
export const realisations = sqliteTable(
  "realisations",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    titre: text("titre").notNull(),
    description: text("description").notNull(),
    dateRealisation: text("date_realisation"),
    photoCheminR2: text("photo_chemin_r2"),
    // Lien externe facultatif affiché comme bouton "En savoir plus" (post
    // réseau social, article de presse, page dédiée…).
    lienExterne: text("lien_externe"),
    ordreAffichage: integer("ordre_affichage").notNull().default(0),
    actif: integer("actif", { mode: "boolean" }).notNull().default(true),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_realisations_ordre").on(t.ordreAffichage)]
);

/**
 * Sadaqas (œuvres caritatives) affichées sur la page "Nos sadaqas". Le titre
 * reste la donnée de référence ; photo et lien "En savoir plus" sont
 * facultatifs et modifiables depuis le dashboard admin. Sans photo, le site
 * public retombe sur une image par défaut (voir apps/site/app/nos-sadaqas).
 */
export const sadaqas = sqliteTable(
  "sadaqas",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    titre: text("titre").notNull(),
    photoCheminR2: text("photo_chemin_r2"),
    lienExterne: text("lien_externe"),
    ordreAffichage: integer("ordre_affichage").notNull().default(0),
    actif: integer("actif", { mode: "boolean" }).notNull().default(true),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_sadaqas_ordre").on(t.ordreAffichage)]
);

/** Actualités publiées sur la page "Actualités" du site vitrine. */
export const actualites = sqliteTable(
  "actualites",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    titre: text("titre").notNull(),
    slug: text("slug").notNull(),
    resume: text("resume").notNull(),
    contenu: text("contenu").notNull(),
    photoCheminR2: text("photo_chemin_r2"),
    statut: text("statut", { enum: ["Brouillon", "Publiee"] }).notNull().default("Brouillon"),
    publieLe: text("publie_le"),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [unique("uq_actualites_slug").on(t.slug), index("idx_actualites_statut").on(t.statut)]
);

/** Contacts WhatsApp affichés sur la page "Adhésion" pour les demandes d'adhésion. */
export const contactsWhatsapp = sqliteTable(
  "contacts_whatsapp",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    nom: text("nom").notNull(),
    fonction: text("fonction"),
    numero: text("numero").notNull(),
    messagePrerempli: text("message_prerempli"),
    ordreAffichage: integer("ordre_affichage").notNull().default(0),
    actif: integer("actif", { mode: "boolean" }).notNull().default(true),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [index("idx_contacts_whatsapp_ordre").on(t.ordreAffichage)]
);

/**
 * Demande d'adhésion publique (formulaire du site vitrine, aucune session
 * requise) : en attente de validation par admin_web/Administrateur. Pas de FK
 * compteNumero (aucun compte n'existe encore à la soumission) ; `compteNumeroCree`
 * n'est renseigné qu'à la validation, qui crée le compte réel.
 */
export const demandesAdhesion = sqliteTable(
  "demandes_adhesion",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    nom: text("nom").notNull(),
    prenoms: text("prenoms").notNull(),
    dateNaissance: text("date_naissance"),
    telephone: text("telephone").notNull(),
    email: text("email"),
    formuleSouhaitee: text("formule_souhaitee", { enum: ["Famille", "Individuel"] }).notNull(),
    message: text("message"),
    statut: text("statut", { enum: ["EnAttente", "Validee", "Refusee"] }).notNull().default("EnAttente"),
    motifRefus: text("motif_refus"),
    compteNumeroCree: integer("compte_numero_cree").references(() => comptes.numero, { onUpdate: "cascade" }),
    creeLe: text("cree_le").notNull(),
    traiteLe: text("traite_le"),
    traiteParUtilisateurId: integer("traite_par_utilisateur_id").references(() => utilisateurs.id),
  },
  (t) => [index("idx_demandes_adhesion_statut").on(t.statut)]
);

/**
 * Réglages du site vitrine à ligne unique (id fixe = 1), gérés par admin_web :
 * photo du bandeau d'accueil, et logo partagé par le site public ET la
 * plateforme de gestion (en-tête de l'admin, écrans de connexion).
 */
export const parametresSite = sqliteTable("parametres_site", {
  id: integer("id").primaryKey(),
  photoAccueilCheminR2: text("photo_accueil_chemin_r2"),
  // Vidéo de présentation jouée en ligne dans l'encart d'accueil (remplace la
  // photo au clic sur lecture, sans changer de page) — même stockage R2 que
  // les images, distingué par son type MIME côté upload.
  videoAccueilCheminR2: text("video_accueil_chemin_r2"),
  logoCheminR2: text("logo_chemin_r2"),
  // Réseaux sociaux affichés sur le site vitrine (en-tête de la page d'accueil) :
  // chaque champ est l'URL complète du profil, ou null si non renseigné/masqué.
  facebookUrl: text("facebook_url"),
  twitterUrl: text("twitter_url"),
  instagramUrl: text("instagram_url"),
  tiktokUrl: text("tiktok_url"),
  youtubeUrl: text("youtube_url"),
  // Cellule de veille (décès d'un adhérent) affichée sur le site vitrine :
  // soutien stocké en texte séparé par virgules (ex. "physique,moral,matériel"),
  // reconstitué en liste côté site. Valeurs par défaut = contenu déjà publié,
  // pour ne rien changer tant que l'admin n'a pas explicitement modifié.
  celluleVeilleDisponibilite: text("cellule_veille_disponibilite").notNull().default("24h/24 et 7j/7"),
  celluleVeilleSoutien: text("cellule_veille_soutien").notNull().default("physique,moral,matériel"),
  celluleVeilleContact1Nom: text("cellule_veille_contact1_nom").default("Cheick Mamadou TRAORÉ"),
  celluleVeilleContact1Tel: text("cellule_veille_contact1_tel").default("06 09 36 62 42"),
  celluleVeilleContact2Nom: text("cellule_veille_contact2_nom").default("Souleymane SACKO"),
  celluleVeilleContact2Tel: text("cellule_veille_contact2_tel").default("07 53 37 77 02"),
  modifieLe: text("modifie_le"),
});

/**
 * Abonnements aux notifications push (Web Push, RFC 8291/8292) : un
 * abonnement par couple (appareil, navigateur) — un adhérent ou un membre de
 * l'équipe peut en avoir plusieurs (un par appareil installé). Exactement un
 * des deux `compteNumero`/`utilisateurId` est renseigné selon le porteur de
 * l'abonnement, jamais les deux (vérifié côté application, pas en base).
 */
export const pushSubscriptions = sqliteTable(
  "push_subscriptions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    compteNumero: integer("compte_numero").references(() => comptes.numero, { onUpdate: "cascade" }),
    utilisateurId: integer("utilisateur_id").references(() => utilisateurs.id),
    endpoint: text("endpoint").notNull().unique(),
    cleP256dh: text("cle_p256dh").notNull(),
    cleAuth: text("cle_auth").notNull(),
    creeLe: text("cree_le").notNull(),
  },
  (t) => [
    index("idx_push_subscriptions_compte").on(t.compteNumero),
    index("idx_push_subscriptions_utilisateur").on(t.utilisateurId),
  ]
);
