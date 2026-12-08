CREATE TABLE `annonces` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`titre` text NOT NULL,
	`message` text NOT NULL,
	`canal_email` integer DEFAULT false NOT NULL,
	`canal_app` integer DEFAULT false NOT NULL,
	`filtre_type` text NOT NULL,
	`filtre_resume` text,
	`nb_destinataires` integer DEFAULT 0 NOT NULL,
	`nb_exclus` integer DEFAULT 0 NOT NULL,
	`cree_par` integer,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`cree_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_annonces_cree_le` ON `annonces` (`cree_le`);--> statement-breakpoint
CREATE TABLE `annonces_destinataires` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`annonce_id` integer NOT NULL,
	`compte_numero` integer NOT NULL,
	`canal` text NOT NULL,
	`statut` text DEFAULT 'Envoye' NOT NULL,
	`lu` integer DEFAULT false NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`annonce_id`) REFERENCES `annonces`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_annonces_destinataires_annonce` ON `annonces_destinataires` (`annonce_id`);--> statement-breakpoint
CREATE INDEX `idx_annonces_destinataires_compte_canal` ON `annonces_destinataires` (`compte_numero`,`canal`);