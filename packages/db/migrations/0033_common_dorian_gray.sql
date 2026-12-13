ALTER TABLE `parametres_site` ADD `cellule_veille_disponibilite` text DEFAULT '24h/24 et 7j/7' NOT NULL;--> statement-breakpoint
ALTER TABLE `parametres_site` ADD `cellule_veille_soutien` text DEFAULT 'physique,moral,matériel' NOT NULL;--> statement-breakpoint
ALTER TABLE `parametres_site` ADD `cellule_veille_contact1_nom` text DEFAULT 'Cheick Mamadou TRAORÉ';--> statement-breakpoint
ALTER TABLE `parametres_site` ADD `cellule_veille_contact1_tel` text DEFAULT '06 09 36 62 42';--> statement-breakpoint
ALTER TABLE `parametres_site` ADD `cellule_veille_contact2_nom` text DEFAULT 'Souleymane SACKO';--> statement-breakpoint
ALTER TABLE `parametres_site` ADD `cellule_veille_contact2_tel` text DEFAULT '07 53 37 77 02';