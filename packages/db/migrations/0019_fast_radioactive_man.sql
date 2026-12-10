ALTER TABLE `parametres_association` ADD `frais_adhesion_senior` integer DEFAULT 80000 NOT NULL;--> statement-breakpoint
ALTER TABLE `parametres_association` ADD `age_senior_min` integer DEFAULT 65 NOT NULL;--> statement-breakpoint
ALTER TABLE `parametres_association` ADD `age_senior_max` integer DEFAULT 74 NOT NULL;