CREATE TABLE `demandes_coordonnees` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`compte_numero` integer NOT NULL,
	`telephone` text,
	`email` text,
	`statut` text DEFAULT 'EnAttente' NOT NULL,
	`motif_refus` text,
	`cree_le` text NOT NULL,
	`traite_le` text,
	`traite_par_utilisateur_id` integer,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action,
	FOREIGN KEY (`traite_par_utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_demandes_coordonnees_compte` ON `demandes_coordonnees` (`compte_numero`);