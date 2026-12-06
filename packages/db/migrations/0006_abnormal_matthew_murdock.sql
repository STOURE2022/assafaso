CREATE TABLE `notifications` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`utilisateur_id` integer NOT NULL,
	`categorie` text NOT NULL,
	`titre` text NOT NULL,
	`message` text,
	`lien` text,
	`lu` integer DEFAULT false NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_notifications_utilisateur_lu` ON `notifications` (`utilisateur_id`,`lu`);--> statement-breakpoint
CREATE INDEX `idx_notifications_cree_le` ON `notifications` (`cree_le`);--> statement-breakpoint
CREATE TABLE `preferences_notification` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`utilisateur_id` integer NOT NULL,
	`categorie` text NOT NULL,
	`dans_app` integer DEFAULT true NOT NULL,
	`push` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_preferences_notification_utilisateur_categorie` ON `preferences_notification` (`utilisateur_id`,`categorie`);--> statement-breakpoint
ALTER TABLE `comptes` ADD `dernier_niveau_notifie` integer DEFAULT 0 NOT NULL;