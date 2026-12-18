ALTER TABLE `demandes_documents` ADD `motif_refus` text;--> statement-breakpoint
ALTER TABLE `demandes_documents` ADD `traite_le` text;--> statement-breakpoint
ALTER TABLE `demandes_documents` ADD `traite_par_utilisateur_id` integer REFERENCES utilisateurs(id);