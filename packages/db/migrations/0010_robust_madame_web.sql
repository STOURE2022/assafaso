CREATE TABLE `assemblees` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`titre` text NOT NULL,
	`date` text NOT NULL,
	`lieu` text,
	`statut` text DEFAULT 'Planifiée' NOT NULL,
	`compte_rendu` text,
	`cree_par` integer,
	`cree_le` text NOT NULL,
	`modifie_le` text,
	FOREIGN KEY (`cree_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `assemblees_ordre_du_jour` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`assemblee_id` integer NOT NULL,
	`ordre` integer NOT NULL,
	`texte` text NOT NULL,
	FOREIGN KEY (`assemblee_id`) REFERENCES `assemblees`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_assemblees_odj_assemblee` ON `assemblees_ordre_du_jour` (`assemblee_id`);--> statement-breakpoint
CREATE TABLE `assemblees_presences` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`assemblee_id` integer NOT NULL,
	`nom` text NOT NULL,
	`compte_numero` integer,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`assemblee_id`) REFERENCES `assemblees`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_assemblees_presences_assemblee` ON `assemblees_presences` (`assemblee_id`);