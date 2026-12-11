CREATE TABLE `actualites` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`titre` text NOT NULL,
	`slug` text NOT NULL,
	`resume` text NOT NULL,
	`contenu` text NOT NULL,
	`photo_chemin_r2` text,
	`statut` text DEFAULT 'Brouillon' NOT NULL,
	`publie_le` text,
	`cree_le` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_actualites_statut` ON `actualites` (`statut`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_actualites_slug` ON `actualites` (`slug`);--> statement-breakpoint
CREATE TABLE `contacts_whatsapp` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nom` text NOT NULL,
	`fonction` text,
	`numero` text NOT NULL,
	`message_prerempli` text,
	`ordre_affichage` integer DEFAULT 0 NOT NULL,
	`actif` integer DEFAULT true NOT NULL,
	`cree_le` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_contacts_whatsapp_ordre` ON `contacts_whatsapp` (`ordre_affichage`);--> statement-breakpoint
CREATE TABLE `demandes_adhesion` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nom` text NOT NULL,
	`prenoms` text NOT NULL,
	`date_naissance` text,
	`telephone` text NOT NULL,
	`email` text,
	`formule_souhaitee` text NOT NULL,
	`message` text,
	`statut` text DEFAULT 'EnAttente' NOT NULL,
	`motif_refus` text,
	`compte_numero_cree` integer,
	`cree_le` text NOT NULL,
	`traite_le` text,
	`traite_par_utilisateur_id` integer,
	FOREIGN KEY (`compte_numero_cree`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action,
	FOREIGN KEY (`traite_par_utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_demandes_adhesion_statut` ON `demandes_adhesion` (`statut`);--> statement-breakpoint
CREATE TABLE `dirigeants` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nom` text NOT NULL,
	`prenom` text NOT NULL,
	`fonction` text NOT NULL,
	`ordre_affichage` integer DEFAULT 0 NOT NULL,
	`photo_chemin_r2` text,
	`actif` integer DEFAULT true NOT NULL,
	`cree_le` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_dirigeants_ordre` ON `dirigeants` (`ordre_affichage`);--> statement-breakpoint
CREATE TABLE `missions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`titre` text NOT NULL,
	`description` text NOT NULL,
	`ordre_affichage` integer DEFAULT 0 NOT NULL,
	`actif` integer DEFAULT true NOT NULL,
	`cree_le` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_missions_ordre` ON `missions` (`ordre_affichage`);--> statement-breakpoint
CREATE TABLE `realisations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`titre` text NOT NULL,
	`description` text NOT NULL,
	`date_realisation` text,
	`photo_chemin_r2` text,
	`ordre_affichage` integer DEFAULT 0 NOT NULL,
	`actif` integer DEFAULT true NOT NULL,
	`cree_le` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_realisations_ordre` ON `realisations` (`ordre_affichage`);