CREATE TABLE `recus` (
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
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recu_origine_id`) REFERENCES `recus`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`genere_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_recus_paiement` ON `recus` (`paiement_id`);--> statement-breakpoint
CREATE INDEX `idx_recus_compte` ON `recus` (`compte_numero`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_recus_numero` ON `recus` (`numero`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_recus_annee_sequence` ON `recus` (`annee`,`sequence`);