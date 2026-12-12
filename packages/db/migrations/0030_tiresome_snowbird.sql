CREATE TABLE `mouvements_tresorerie` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`date` text NOT NULL,
	`type` text NOT NULL,
	`libelle` text NOT NULL,
	`montant` integer NOT NULL,
	`note` text,
	`source` text,
	`cree_par` integer,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`cree_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_mouvements_tresorerie_date` ON `mouvements_tresorerie` (`date`);