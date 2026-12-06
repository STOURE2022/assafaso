CREATE TABLE `remises_banque` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`date` text NOT NULL,
	`montant` integer NOT NULL,
	`total_paiements` integer NOT NULL,
	`ecart_motif` text,
	`depose_par` integer,
	`note` text,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`depose_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `paiements` ADD `remise_id` integer REFERENCES remises_banque(id);--> statement-breakpoint
CREATE INDEX `idx_paiements_remise` ON `paiements` (`remise_id`);