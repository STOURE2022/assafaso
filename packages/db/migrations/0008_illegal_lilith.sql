CREATE TABLE `codes_connexion_membre` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`compte_numero` integer NOT NULL,
	`jeton_hache` text NOT NULL,
	`expire_le` text NOT NULL,
	`utilise` integer DEFAULT false NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_codes_connexion_membre_compte` ON `codes_connexion_membre` (`compte_numero`);--> statement-breakpoint
CREATE INDEX `idx_codes_connexion_membre_jeton` ON `codes_connexion_membre` (`jeton_hache`);--> statement-breakpoint
CREATE TABLE `sessions_membre` (
	`id` text PRIMARY KEY NOT NULL,
	`compte_numero` integer NOT NULL,
	`expire_le` text NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_sessions_membre_compte` ON `sessions_membre` (`compte_numero`);