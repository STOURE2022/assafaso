CREATE TABLE `demandes_personnes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`compte_numero` integer NOT NULL,
	`nom` text NOT NULL,
	`prenom` text NOT NULL,
	`sexe` text,
	`date_naissance` text,
	`pays` text,
	`document_chemin_r2` text,
	`document_nom_original` text,
	`statut` text DEFAULT 'EnAttente' NOT NULL,
	`motif_refus` text,
	`date_entree_validee` text,
	`cree_le` text NOT NULL,
	`traite_le` text,
	`traite_par_utilisateur_id` integer,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`traite_par_utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_demandes_personnes_compte` ON `demandes_personnes` (`compte_numero`);