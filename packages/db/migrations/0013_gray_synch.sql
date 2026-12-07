ALTER TABLE `comptes` ADD `mot_de_passe_hache` text;--> statement-breakpoint
ALTER TABLE `comptes` ADD `tentatives_connexion_membre` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `comptes` ADD `verrou_membre_jusqua` text;