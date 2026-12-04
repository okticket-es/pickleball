CREATE TABLE `auth_session` (
	`token` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`user_agent` text,
	FOREIGN KEY (`user_id`) REFERENCES `player`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_session_expires` ON `auth_session` (`expires_at`);--> statement-breakpoint
CREATE INDEX `idx_session_user` ON `auth_session` (`user_id`);--> statement-breakpoint
CREATE TABLE `match_player` (
	`match_id` integer NOT NULL,
	`player_id` integer NOT NULL,
	`side` integer NOT NULL,
	PRIMARY KEY(`match_id`, `player_id`),
	FOREIGN KEY (`match_id`) REFERENCES `match`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`player_id`) REFERENCES `player`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_match_player_player` ON `match_player` (`player_id`);--> statement-breakpoint
CREATE TABLE `match` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`format` text NOT NULL,
	`scoring` text NOT NULL,
	`season` text NOT NULL,
	`played_at` integer NOT NULL,
	`score_1` integer NOT NULL,
	`score_2` integer NOT NULL,
	`recorded_by` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`recorded_by`) REFERENCES `player`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_match_season` ON `match` (`season`,`format`,`played_at`);--> statement-breakpoint
CREATE TABLE `player` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`oidc_sub` text,
	`name` text NOT NULL,
	`picture` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `player_email_unique` ON `player` (`email`);--> statement-breakpoint
CREATE UNIQUE INDEX `player_oidc_sub_unique` ON `player` (`oidc_sub`);