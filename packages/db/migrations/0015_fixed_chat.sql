CREATE TABLE `releves_bancaires` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nom_fichier` text NOT NULL,
	`nb_lignes` integer DEFAULT 0 NOT NULL,
	`nb_doublons` integer DEFAULT 0 NOT NULL,
	`nb_rapprochees_auto` integer DEFAULT 0 NOT NULL,
	`importe_par` integer,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`importe_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `releves_lignes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`releve_id` integer NOT NULL,
	`date` text NOT NULL,
	`libelle` text NOT NULL,
	`montant` integer NOT NULL,
	`empreinte` text NOT NULL,
	`statut` text DEFAULT 'NonRapprochee' NOT NULL,
	`compte_suggere_numero` integer,
	`score_suggestion` integer DEFAULT 0 NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`releve_id`) REFERENCES `releves_bancaires`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`compte_suggere_numero`) REFERENCES `comptes`(`numero`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_releves_lignes_releve` ON `releves_lignes` (`releve_id`);--> statement-breakpoint
CREATE INDEX `idx_releves_lignes_empreinte` ON `releves_lignes` (`empreinte`);--> statement-breakpoint
CREATE INDEX `idx_releves_lignes_statut` ON `releves_lignes` (`statut`);--> statement-breakpoint
ALTER TABLE `paiements` ADD `releve_ligne_id` integer REFERENCES releves_lignes(id);--> statement-breakpoint
ALTER TABLE `parametres_association` ADD `validation_auto_releve_active` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `parametres_association` ADD `seuil_validation_auto_releve` integer DEFAULT 90 NOT NULL;