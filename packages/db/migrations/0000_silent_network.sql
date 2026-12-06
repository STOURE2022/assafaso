CREATE TABLE `codes_connexion` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`code_hache` text NOT NULL,
	`expire_le` text NOT NULL,
	`utilise` integer DEFAULT false NOT NULL,
	`tentatives` integer DEFAULT 0 NOT NULL,
	`cree_le` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_codes_connexion_email` ON `codes_connexion` (`email`);--> statement-breakpoint
CREATE TABLE `journal_audit` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`utilisateur_id` integer,
	`action` text NOT NULL,
	`cible` text,
	`details` text,
	`date` text NOT NULL,
	FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_journal_audit_date` ON `journal_audit` (`date`);--> statement-breakpoint
CREATE TABLE `parametres_association` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nom_association` text DEFAULT 'ASOFASO' NOT NULL,
	`iban` text,
	`bic` text,
	`titulaire_compte` text,
	`numero_wero` text,
	`tarif_famille` integer DEFAULT 1000 NOT NULL,
	`tarif_individuel` integer DEFAULT 1000 NOT NULL,
	`frais_adhesion_standard` integer DEFAULT 12000 NOT NULL,
	`jour_limite` integer DEFAULT 10 NOT NULL,
	`debut_suivi` text DEFAULT '2024-01-01' NOT NULL,
	`age_limite_famille` integer DEFAULT 65 NOT NULL,
	`delai_min_relance_jours` integer DEFAULT 14 NOT NULL,
	`seuil_niveau1` integer DEFAULT 1 NOT NULL,
	`seuil_niveau2` integer DEFAULT 2 NOT NULL,
	`seuil_niveau3` integer DEFAULT 4 NOT NULL,
	`seuil_niveau4` integer DEFAULT 6 NOT NULL,
	`modele_relance_niveau1` text,
	`signature_tresorier` text,
	`modifie_le` text NOT NULL,
	`modifie_par` integer,
	FOREIGN KEY (`modifie_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`utilisateur_id` integer NOT NULL,
	`expire_le` text NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_sessions_utilisateur` ON `sessions` (`utilisateur_id`);--> statement-breakpoint
CREATE TABLE `tarifs_historique` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`periode_debut` text NOT NULL,
	`periode_fin` text,
	`tarif_famille` integer NOT NULL,
	`tarif_individuel` integer NOT NULL,
	`modifie_par` integer,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`modifie_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_tarifs_historique_periode` ON `tarifs_historique` (`periode_debut`);--> statement-breakpoint
CREATE TABLE `utilisateurs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`nom` text NOT NULL,
	`role` text NOT NULL,
	`actif` integer DEFAULT true NOT NULL,
	`cree_le` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_utilisateurs_email` ON `utilisateurs` (`email`);