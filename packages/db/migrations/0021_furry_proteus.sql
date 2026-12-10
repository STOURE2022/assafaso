PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_parametres_association` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`nom_association` text DEFAULT 'ASOFASO' NOT NULL,
	`iban` text,
	`bic` text,
	`titulaire_compte` text,
	`numero_wero` text,
	`tarif_famille` integer DEFAULT 1000 NOT NULL,
	`tarif_individuel` integer DEFAULT 1000 NOT NULL,
	`frais_adhesion_standard` integer DEFAULT 12000 NOT NULL,
	`frais_adhesion_senior` integer DEFAULT 80000 NOT NULL,
	`age_senior_min` integer DEFAULT 65 NOT NULL,
	`age_senior_max` integer DEFAULT 74 NOT NULL,
	`jour_limite` integer DEFAULT 10 NOT NULL,
	`debut_suivi` text DEFAULT '2024-01-01' NOT NULL,
	`age_limite_famille` integer DEFAULT 65 NOT NULL,
	`delai_min_relance_jours` integer DEFAULT 14 NOT NULL,
	`seuil_niveau1` integer DEFAULT 1 NOT NULL,
	`seuil_niveau2` integer DEFAULT 2 NOT NULL,
	`seuil_niveau3` integer DEFAULT 4 NOT NULL,
	`seuil_niveau4` integer DEFAULT 6 NOT NULL,
	`modele_relance_niveau1` text,
	`modele_relance_niveau2` text,
	`modele_relance_niveau3` text,
	`modele_relance_niveau4` text,
	`envoi_automatique` integer DEFAULT false NOT NULL,
	`signature_tresorier` text,
	`validation_auto_releve_active` integer DEFAULT false NOT NULL,
	`seuil_validation_auto_releve` integer DEFAULT 90 NOT NULL,
	`plafond_declarations_par_jour` integer DEFAULT 36 NOT NULL,
	`delai_alerte_declaration_jours` integer DEFAULT 3 NOT NULL,
	`modifie_le` text NOT NULL,
	`modifie_par` integer,
	FOREIGN KEY (`modifie_par`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `__new_parametres_association`("id", "nom_association", "iban", "bic", "titulaire_compte", "numero_wero", "tarif_famille", "tarif_individuel", "frais_adhesion_standard", "frais_adhesion_senior", "age_senior_min", "age_senior_max", "jour_limite", "debut_suivi", "age_limite_famille", "delai_min_relance_jours", "seuil_niveau1", "seuil_niveau2", "seuil_niveau3", "seuil_niveau4", "modele_relance_niveau1", "modele_relance_niveau2", "modele_relance_niveau3", "modele_relance_niveau4", "envoi_automatique", "signature_tresorier", "validation_auto_releve_active", "seuil_validation_auto_releve", "plafond_declarations_par_jour", "delai_alerte_declaration_jours", "modifie_le", "modifie_par") SELECT "id", "nom_association", "iban", "bic", "titulaire_compte", "numero_wero", "tarif_famille", "tarif_individuel", "frais_adhesion_standard", "frais_adhesion_senior", "age_senior_min", "age_senior_max", "jour_limite", "debut_suivi", "age_limite_famille", "delai_min_relance_jours", "seuil_niveau1", "seuil_niveau2", "seuil_niveau3", "seuil_niveau4", "modele_relance_niveau1", "modele_relance_niveau2", "modele_relance_niveau3", "modele_relance_niveau4", "envoi_automatique", "signature_tresorier", "validation_auto_releve_active", "seuil_validation_auto_releve", "plafond_declarations_par_jour", "delai_alerte_declaration_jours", "modifie_le", "modifie_par" FROM `parametres_association`;--> statement-breakpoint
DROP TABLE `parametres_association`;--> statement-breakpoint
ALTER TABLE `__new_parametres_association` RENAME TO `parametres_association`;--> statement-breakpoint
PRAGMA foreign_keys=ON;