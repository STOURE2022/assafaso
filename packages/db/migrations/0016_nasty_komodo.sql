ALTER TABLE `personnes` ADD `statut_eligibilite_dependant` text DEFAULT 'Eligible' NOT NULL;--> statement-breakpoint
ALTER TABLE `personnes` ADD `sursis_jusquau` text;--> statement-breakpoint
ALTER TABLE `personnes` ADD `sursis_utilise` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `personnes` ADD `derniere_alerte_eligibilite` text DEFAULT 'Aucune' NOT NULL;