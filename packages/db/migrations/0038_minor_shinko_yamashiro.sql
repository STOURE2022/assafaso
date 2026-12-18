DROP TABLE `codes_connexion`;--> statement-breakpoint
ALTER TABLE `utilisateurs` ADD `totp_secret` text;--> statement-breakpoint
ALTER TABLE `utilisateurs` ADD `totp_actif` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `utilisateurs` ADD `tentatives_connexion` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `utilisateurs` ADD `verrou_connexion_jusqua` text;