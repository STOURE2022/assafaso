CREATE TABLE `historique_compte` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`compte_numero` integer NOT NULL,
	`type_evenement` text NOT NULL,
	`date` text,
	`description` text NOT NULL,
	`source` text,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_historique_compte_compte` ON `historique_compte` (`compte_numero`);--> statement-breakpoint
CREATE TABLE `mois_non_regles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`compte_numero` integer NOT NULL,
	`periode` text NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_mois_non_regles_compte` ON `mois_non_regles` (`compte_numero`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_mois_non_regles_compte_periode` ON `mois_non_regles` (`compte_numero`,`periode`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_annonces_destinataires` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`annonce_id` integer NOT NULL,
	`compte_numero` integer NOT NULL,
	`canal` text NOT NULL,
	`statut` text DEFAULT 'Envoye' NOT NULL,
	`lu` integer DEFAULT false NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`annonce_id`) REFERENCES `annonces`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_annonces_destinataires`("id", "annonce_id", "compte_numero", "canal", "statut", "lu", "cree_le") SELECT "id", "annonce_id", "compte_numero", "canal", "statut", "lu", "cree_le" FROM `annonces_destinataires`;--> statement-breakpoint
DROP TABLE `annonces_destinataires`;--> statement-breakpoint
ALTER TABLE `__new_annonces_destinataires` RENAME TO `annonces_destinataires`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `idx_annonces_destinataires_annonce` ON `annonces_destinataires` (`annonce_id`);--> statement-breakpoint
CREATE INDEX `idx_annonces_destinataires_compte_canal` ON `annonces_destinataires` (`compte_numero`,`canal`);--> statement-breakpoint
CREATE TABLE `__new_assemblees_presences` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`assemblee_id` integer NOT NULL,
	`nom` text NOT NULL,
	`compte_numero` integer,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`assemblee_id`) REFERENCES `assemblees`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_assemblees_presences`("id", "assemblee_id", "nom", "compte_numero", "cree_le") SELECT "id", "assemblee_id", "nom", "compte_numero", "cree_le" FROM `assemblees_presences`;--> statement-breakpoint
DROP TABLE `assemblees_presences`;--> statement-breakpoint
ALTER TABLE `__new_assemblees_presences` RENAME TO `assemblees_presences`;--> statement-breakpoint
CREATE INDEX `idx_assemblees_presences_assemblee` ON `assemblees_presences` (`assemblee_id`);--> statement-breakpoint
CREATE TABLE `__new_cagnottes_contributions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cagnotte_id` integer NOT NULL,
	`nom` text NOT NULL,
	`compte_numero` integer,
	`montant` integer NOT NULL,
	`mode` text NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`cagnotte_id`) REFERENCES `cagnottes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_cagnottes_contributions`("id", "cagnotte_id", "nom", "compte_numero", "montant", "mode", "cree_le") SELECT "id", "cagnotte_id", "nom", "compte_numero", "montant", "mode", "cree_le" FROM `cagnottes_contributions`;--> statement-breakpoint
DROP TABLE `cagnottes_contributions`;--> statement-breakpoint
ALTER TABLE `__new_cagnottes_contributions` RENAME TO `cagnottes_contributions`;--> statement-breakpoint
CREATE INDEX `idx_cagnottes_contributions_cagnotte` ON `cagnottes_contributions` (`cagnotte_id`);--> statement-breakpoint
CREATE TABLE `__new_codes_connexion_membre` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`compte_numero` integer NOT NULL,
	`jeton_hache` text NOT NULL,
	`expire_le` text NOT NULL,
	`utilise` integer DEFAULT false NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_codes_connexion_membre`("id", "compte_numero", "jeton_hache", "expire_le", "utilise", "cree_le") SELECT "id", "compte_numero", "jeton_hache", "expire_le", "utilise", "cree_le" FROM `codes_connexion_membre`;--> statement-breakpoint
DROP TABLE `codes_connexion_membre`;--> statement-breakpoint
ALTER TABLE `__new_codes_connexion_membre` RENAME TO `codes_connexion_membre`;--> statement-breakpoint
CREATE INDEX `idx_codes_connexion_membre_compte` ON `codes_connexion_membre` (`compte_numero`);--> statement-breakpoint
CREATE INDEX `idx_codes_connexion_membre_jeton` ON `codes_connexion_membre` (`jeton_hache`);--> statement-breakpoint
CREATE TABLE `__new_demandes_personnes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`compte_numero` integer NOT NULL,
	`nom` text NOT NULL,
	`prenom` text NOT NULL,
	`sexe` text,
	`date_naissance` text,
	`pays` text,
	`document_chemin_r2` text,
	`document_nom_original` text,
	`statut` text DEFAULT 'EnAttente' NOT NULL,
	`motif_refus` text,
	`date_entree_validee` text,
	`cree_le` text NOT NULL,
	`traite_le` text,
	`traite_par_utilisateur_id` integer,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action,
	FOREIGN KEY (`traite_par_utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_demandes_personnes`("id", "compte_numero", "nom", "prenom", "sexe", "date_naissance", "pays", "document_chemin_r2", "document_nom_original", "statut", "motif_refus", "date_entree_validee", "cree_le", "traite_le", "traite_par_utilisateur_id") SELECT "id", "compte_numero", "nom", "prenom", "sexe", "date_naissance", "pays", "document_chemin_r2", "document_nom_original", "statut", "motif_refus", "date_entree_validee", "cree_le", "traite_le", "traite_par_utilisateur_id" FROM `demandes_personnes`;--> statement-breakpoint
DROP TABLE `demandes_personnes`;--> statement-breakpoint
ALTER TABLE `__new_demandes_personnes` RENAME TO `demandes_personnes`;--> statement-breakpoint
CREATE INDEX `idx_demandes_personnes_compte` ON `demandes_personnes` (`compte_numero`);--> statement-breakpoint
CREATE TABLE `__new_dossiers_deces` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`personne_id` integer NOT NULL,
	`compte_numero` integer NOT NULL,
	`statut` text DEFAULT 'Ouvert' NOT NULL,
	`obseques` text,
	`cree_par` integer,
	`cree_le` text NOT NULL,
	`modifie_le` text,
	FOREIGN KEY (`personne_id`) REFERENCES `personnes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action,
	FOREIGN KEY (`cree_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_dossiers_deces`("id", "personne_id", "compte_numero", "statut", "obseques", "cree_par", "cree_le", "modifie_le") SELECT "id", "personne_id", "compte_numero", "statut", "obseques", "cree_par", "cree_le", "modifie_le" FROM `dossiers_deces`;--> statement-breakpoint
DROP TABLE `dossiers_deces`;--> statement-breakpoint
ALTER TABLE `__new_dossiers_deces` RENAME TO `dossiers_deces`;--> statement-breakpoint
CREATE INDEX `idx_dossiers_deces_compte` ON `dossiers_deces` (`compte_numero`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_dossiers_deces_personne` ON `dossiers_deces` (`personne_id`);--> statement-breakpoint
CREATE TABLE `__new_paiements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`compte_numero` integer NOT NULL,
	`date_paiement` text,
	`type` text NOT NULL,
	`mois_concerne` text,
	`montant` integer NOT NULL,
	`mode` text NOT NULL,
	`note` text,
	`origine` text NOT NULL,
	`statut` text DEFAULT 'valide' NOT NULL,
	`motif_annulation` text,
	`anticipe` integer DEFAULT false NOT NULL,
	`saisi_par` integer,
	`valide_par` integer,
	`remise_id` integer,
	`releve_ligne_id` integer,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action,
	FOREIGN KEY (`saisi_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`valide_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`remise_id`) REFERENCES `remises_banque`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`releve_ligne_id`) REFERENCES `releves_lignes`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_paiements`("id", "compte_numero", "date_paiement", "type", "mois_concerne", "montant", "mode", "note", "origine", "statut", "motif_annulation", "anticipe", "saisi_par", "valide_par", "remise_id", "releve_ligne_id", "cree_le") SELECT "id", "compte_numero", "date_paiement", "type", "mois_concerne", "montant", "mode", "note", "origine", "statut", "motif_annulation", "anticipe", "saisi_par", "valide_par", "remise_id", "releve_ligne_id", "cree_le" FROM `paiements`;--> statement-breakpoint
DROP TABLE `paiements`;--> statement-breakpoint
ALTER TABLE `__new_paiements` RENAME TO `paiements`;--> statement-breakpoint
CREATE INDEX `idx_paiements_compte` ON `paiements` (`compte_numero`);--> statement-breakpoint
CREATE INDEX `idx_paiements_mois` ON `paiements` (`mois_concerne`);--> statement-breakpoint
CREATE INDEX `idx_paiements_statut` ON `paiements` (`statut`);--> statement-breakpoint
CREATE INDEX `idx_paiements_remise` ON `paiements` (`remise_id`);--> statement-breakpoint
CREATE TABLE `__new_personnes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`compte_numero` integer NOT NULL,
	`role` text NOT NULL,
	`sexe` text,
	`nom` text NOT NULL,
	`prenom` text NOT NULL,
	`date_entree` text,
	`date_naissance` text,
	`pays` text,
	`date_deces` text,
	`obseques_rapatriement` text,
	`lien_parente` text,
	`statut_eligibilite_dependant` text DEFAULT 'Eligible' NOT NULL,
	`sursis_jusquau` text,
	`sursis_utilise` integer DEFAULT false NOT NULL,
	`derniere_alerte_eligibilite` text DEFAULT 'Aucune' NOT NULL,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_personnes`("id", "compte_numero", "role", "sexe", "nom", "prenom", "date_entree", "date_naissance", "pays", "date_deces", "obseques_rapatriement", "lien_parente", "statut_eligibilite_dependant", "sursis_jusquau", "sursis_utilise", "derniere_alerte_eligibilite") SELECT "id", "compte_numero", "role", "sexe", "nom", "prenom", "date_entree", "date_naissance", "pays", "date_deces", "obseques_rapatriement", "lien_parente", "statut_eligibilite_dependant", "sursis_jusquau", "sursis_utilise", "derniere_alerte_eligibilite" FROM `personnes`;--> statement-breakpoint
DROP TABLE `personnes`;--> statement-breakpoint
ALTER TABLE `__new_personnes` RENAME TO `personnes`;--> statement-breakpoint
CREATE INDEX `idx_personnes_compte` ON `personnes` (`compte_numero`);--> statement-breakpoint
CREATE TABLE `__new_recus` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`numero` text NOT NULL,
	`annee` integer NOT NULL,
	`sequence` integer NOT NULL,
	`type` text DEFAULT 'Recu' NOT NULL,
	`paiement_id` integer NOT NULL,
	`compte_numero` integer NOT NULL,
	`recu_origine_id` integer,
	`montant` integer NOT NULL,
	`periode_libelle` text,
	`chemin_r2` text NOT NULL,
	`genere_le` text NOT NULL,
	`genere_par` integer,
	FOREIGN KEY (`paiement_id`) REFERENCES `paiements`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action,
	FOREIGN KEY (`recu_origine_id`) REFERENCES `recus`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`genere_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_recus`("id", "numero", "annee", "sequence", "type", "paiement_id", "compte_numero", "recu_origine_id", "montant", "periode_libelle", "chemin_r2", "genere_le", "genere_par") SELECT "id", "numero", "annee", "sequence", "type", "paiement_id", "compte_numero", "recu_origine_id", "montant", "periode_libelle", "chemin_r2", "genere_le", "genere_par" FROM `recus`;--> statement-breakpoint
DROP TABLE `recus`;--> statement-breakpoint
ALTER TABLE `__new_recus` RENAME TO `recus`;--> statement-breakpoint
CREATE INDEX `idx_recus_paiement` ON `recus` (`paiement_id`);--> statement-breakpoint
CREATE INDEX `idx_recus_compte` ON `recus` (`compte_numero`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_recus_numero` ON `recus` (`numero`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_recus_annee_sequence` ON `recus` (`annee`,`sequence`);--> statement-breakpoint
CREATE TABLE `__new_relances` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`date` text NOT NULL,
	`compte_numero` integer NOT NULL,
	`niveau` integer NOT NULL,
	`canal` text NOT NULL,
	`message` text NOT NULL,
	`resultat` text NOT NULL,
	`commentaire` text,
	`cree_par` integer,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action,
	FOREIGN KEY (`cree_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_relances`("id", "date", "compte_numero", "niveau", "canal", "message", "resultat", "commentaire", "cree_par", "cree_le") SELECT "id", "date", "compte_numero", "niveau", "canal", "message", "resultat", "commentaire", "cree_par", "cree_le" FROM `relances`;--> statement-breakpoint
DROP TABLE `relances`;--> statement-breakpoint
ALTER TABLE `__new_relances` RENAME TO `relances`;--> statement-breakpoint
CREATE INDEX `idx_relances_compte` ON `relances` (`compte_numero`);--> statement-breakpoint
CREATE INDEX `idx_relances_date` ON `relances` (`date`);--> statement-breakpoint
CREATE TABLE `__new_releves_lignes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`releve_id` integer NOT NULL,
	`date` text NOT NULL,
	`libelle` text NOT NULL,
	`montant` integer NOT NULL,
	`empreinte` text NOT NULL,
	`statut` text DEFAULT 'NonRapprochee' NOT NULL,
	`compte_suggere_numero` integer,
	`score_suggestion` integer DEFAULT 0 NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`releve_id`) REFERENCES `releves_bancaires`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`compte_suggere_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_releves_lignes`("id", "releve_id", "date", "libelle", "montant", "empreinte", "statut", "compte_suggere_numero", "score_suggestion", "cree_le") SELECT "id", "releve_id", "date", "libelle", "montant", "empreinte", "statut", "compte_suggere_numero", "score_suggestion", "cree_le" FROM `releves_lignes`;--> statement-breakpoint
DROP TABLE `releves_lignes`;--> statement-breakpoint
ALTER TABLE `__new_releves_lignes` RENAME TO `releves_lignes`;--> statement-breakpoint
CREATE INDEX `idx_releves_lignes_releve` ON `releves_lignes` (`releve_id`);--> statement-breakpoint
CREATE INDEX `idx_releves_lignes_empreinte` ON `releves_lignes` (`empreinte`);--> statement-breakpoint
CREATE INDEX `idx_releves_lignes_statut` ON `releves_lignes` (`statut`);--> statement-breakpoint
CREATE TABLE `__new_sessions_membre` (
	`id` text PRIMARY KEY NOT NULL,
	`compte_numero` integer NOT NULL,
	`expire_le` text NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_sessions_membre`("id", "compte_numero", "expire_le", "cree_le") SELECT "id", "compte_numero", "expire_le", "cree_le" FROM `sessions_membre`;--> statement-breakpoint
DROP TABLE `sessions_membre`;--> statement-breakpoint
ALTER TABLE `__new_sessions_membre` RENAME TO `sessions_membre`;--> statement-breakpoint
CREATE INDEX `idx_sessions_membre_compte` ON `sessions_membre` (`compte_numero`);--> statement-breakpoint
ALTER TABLE `comptes` ADD `numero_provisoire` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `comptes` ADD `date_adhesion_deduite` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `comptes` ADD `date_entree_registre` text;--> statement-breakpoint
ALTER TABLE `comptes` ADD `source` text;