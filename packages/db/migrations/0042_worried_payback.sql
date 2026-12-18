CREATE TABLE `demandes_documents` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`compte_numero` integer NOT NULL,
	`libelle` text NOT NULL,
	`note` text,
	`statut` text DEFAULT 'EnAttente' NOT NULL,
	`document_chemin_r2` text,
	`document_nom_original` text,
	`document_type_mime` text,
	`document_taille_octets` integer,
	`demande_par_utilisateur_id` integer,
	`demande_le` text NOT NULL,
	`recu_le` text,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action,
	FOREIGN KEY (`demande_par_utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_demandes_documents_compte` ON `demandes_documents` (`compte_numero`);