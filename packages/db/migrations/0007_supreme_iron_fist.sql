CREATE TABLE `diagnostics_rapports` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nb_comptes` integer NOT NULL,
	`nb_paiements` integer NOT NULL,
	`resultats_json` text NOT NULL,
	`cree_le` text NOT NULL
);
