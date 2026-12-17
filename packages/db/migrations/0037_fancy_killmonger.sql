PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_recus` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`numero` text NOT NULL,
	`annee` integer NOT NULL,
	`sequence` integer NOT NULL,
	`type` text DEFAULT 'Recu' NOT NULL,
	`paiement_id` integer,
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
CREATE TABLE `_recus_origine_backup` AS SELECT `id`, `recu_origine_id` FROM `__new_recus` WHERE `recu_origine_id` IS NOT NULL;--> statement-breakpoint
UPDATE `__new_recus` SET `recu_origine_id` = NULL;--> statement-breakpoint
DROP TABLE `recus`;--> statement-breakpoint
ALTER TABLE `__new_recus` RENAME TO `recus`;--> statement-breakpoint
UPDATE `recus` SET `recu_origine_id` = (SELECT `recu_origine_id` FROM `_recus_origine_backup` WHERE `_recus_origine_backup`.`id` = `recus`.`id`) WHERE `id` IN (SELECT `id` FROM `_recus_origine_backup`);--> statement-breakpoint
DROP TABLE `_recus_origine_backup`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `idx_recus_paiement` ON `recus` (`paiement_id`);--> statement-breakpoint
CREATE INDEX `idx_recus_compte` ON `recus` (`compte_numero`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_recus_numero` ON `recus` (`numero`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_recus_annee_sequence` ON `recus` (`annee`,`sequence`);--> statement-breakpoint
ALTER TABLE `parametres_association` ADD `recus_annuels_actif` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `parametres_association` ADD `recus_annuels_mois` integer DEFAULT 12 NOT NULL;--> statement-breakpoint
ALTER TABLE `parametres_association` ADD `recus_annuels_jour` integer DEFAULT 5 NOT NULL;--> statement-breakpoint
ALTER TABLE `parametres_association` ADD `derniere_annee_recus_annuels_generes` integer;