CREATE TABLE `sadaqas` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`titre` text NOT NULL,
	`photo_chemin_r2` text,
	`lien_externe` text,
	`ordre_affichage` integer DEFAULT 0 NOT NULL,
	`actif` integer DEFAULT true NOT NULL,
	`cree_le` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_sadaqas_ordre` ON `sadaqas` (`ordre_affichage`);--> statement-breakpoint
INSERT INTO `sadaqas` (`titre`, `ordre_affichage`, `cree_le`) VALUES
	('Forages et puits (sadaqa jariya)', 0, CURRENT_TIMESTAMP),
	('Dons de kits alimentaires au mois de Ramadan', 1, CURRENT_TIMESTAMP),
	('Dons de Corans et tapis de prière à un centre coranique', 2, CURRENT_TIMESTAMP),
	('Dons pécuniaires aux déplacés', 3, CURRENT_TIMESTAMP);