CREATE TABLE `preferences_affichage` (
	`utilisateur_id` integer PRIMARY KEY NOT NULL,
	`theme` text DEFAULT 'auto' NOT NULL,
	`taille_texte` text DEFAULT 'normale' NOT NULL,
	`contraste` integer DEFAULT false NOT NULL,
	`modifie_le` text NOT NULL,
	FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
