CREATE TABLE `comptes` (
	`numero` integer PRIMARY KEY NOT NULL,
	`nom_payeur` text NOT NULL,
	`prenoms_payeur` text NOT NULL,
	`formule` text NOT NULL,
	`statut` text DEFAULT 'Actif' NOT NULL,
	`debut_cotisation` text NOT NULL,
	`fin_cotisation` text,
	`frais_adhesion_dus` integer DEFAULT 12000 NOT NULL,
	`telephone` text,
	`email` text,
	`canal_prefere` text,
	`consentement_service` integer DEFAULT true NOT NULL,
	`consentement_annonces` integer DEFAULT false NOT NULL,
	`remarque` text,
	`cree_le` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_comptes_statut` ON `comptes` (`statut`);--> statement-breakpoint
CREATE INDEX `idx_comptes_formule` ON `comptes` (`formule`);--> statement-breakpoint
CREATE TABLE `paiements` (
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
	`saisi_par` integer,
	`valide_par` integer,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`saisi_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`valide_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_paiements_compte` ON `paiements` (`compte_numero`);--> statement-breakpoint
CREATE INDEX `idx_paiements_mois` ON `paiements` (`mois_concerne`);--> statement-breakpoint
CREATE INDEX `idx_paiements_statut` ON `paiements` (`statut`);--> statement-breakpoint
CREATE TABLE `personnes` (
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
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_personnes_compte` ON `personnes` (`compte_numero`);