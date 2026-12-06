CREATE TABLE `cagnottes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`titre` text NOT NULL,
	`description` text,
	`objectif` integer,
	`statut` text DEFAULT 'Ouverte' NOT NULL,
	`dossier_deces_id` integer,
	`cree_par` integer,
	`cree_le` text NOT NULL,
	`modifie_le` text,
	FOREIGN KEY (`dossier_deces_id`) REFERENCES `dossiers_deces`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cree_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `cagnottes_contributions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cagnotte_id` integer NOT NULL,
	`nom` text NOT NULL,
	`compte_numero` integer,
	`montant` integer NOT NULL,
	`mode` text NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`cagnotte_id`) REFERENCES `cagnottes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_cagnottes_contributions_cagnotte` ON `cagnottes_contributions` (`cagnotte_id`);