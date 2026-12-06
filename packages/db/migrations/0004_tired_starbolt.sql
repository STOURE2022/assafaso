CREATE TABLE `relances` (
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
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cree_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_relances_compte` ON `relances` (`compte_numero`);--> statement-breakpoint
CREATE INDEX `idx_relances_date` ON `relances` (`date`);--> statement-breakpoint
ALTER TABLE `parametres_association` ADD `modele_relance_niveau2` text;--> statement-breakpoint
ALTER TABLE `parametres_association` ADD `modele_relance_niveau3` text;--> statement-breakpoint
ALTER TABLE `parametres_association` ADD `modele_relance_niveau4` text;--> statement-breakpoint
ALTER TABLE `parametres_association` ADD `envoi_automatique` integer DEFAULT false NOT NULL;