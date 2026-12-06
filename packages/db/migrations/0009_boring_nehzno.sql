CREATE TABLE `dossiers_deces` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`personne_id` integer NOT NULL,
	`compte_numero` integer NOT NULL,
	`statut` text DEFAULT 'Ouvert' NOT NULL,
	`obseques` text,
	`cree_par` integer,
	`cree_le` text NOT NULL,
	`modifie_le` text,
	FOREIGN KEY (`personne_id`) REFERENCES `personnes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cree_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_dossiers_deces_compte` ON `dossiers_deces` (`compte_numero`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_dossiers_deces_personne` ON `dossiers_deces` (`personne_id`);--> statement-breakpoint
CREATE TABLE `dossiers_deces_notes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`dossier_id` integer NOT NULL,
	`texte` text NOT NULL,
	`auteur_id` integer,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`dossier_id`) REFERENCES `dossiers_deces`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`auteur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_dossiers_deces_notes_dossier` ON `dossiers_deces_notes` (`dossier_id`);