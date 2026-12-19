CREATE TABLE `push_subscriptions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`compte_numero` integer,
	`utilisateur_id` integer,
	`endpoint` text NOT NULL,
	`cle_p256dh` text NOT NULL,
	`cle_auth` text NOT NULL,
	`cree_le` text NOT NULL,
	FOREIGN KEY (`compte_numero`) REFERENCES `comptes`(`numero`) ON UPDATE cascade ON DELETE no action,
	FOREIGN KEY (`utilisateur_id`) REFERENCES `utilisateurs`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `push_subscriptions_endpoint_unique` ON `push_subscriptions` (`endpoint`);--> statement-breakpoint
CREATE INDEX `idx_push_subscriptions_compte` ON `push_subscriptions` (`compte_numero`);--> statement-breakpoint
CREATE INDEX `idx_push_subscriptions_utilisateur` ON `push_subscriptions` (`utilisateur_id`);