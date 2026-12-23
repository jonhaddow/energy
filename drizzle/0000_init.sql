CREATE TABLE `energy_backfill` (
	`fuel` text PRIMARY KEY NOT NULL,
	`done_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `energy_day_total` (
	`fuel` text NOT NULL,
	`day` text NOT NULL,
	`wh` integer NOT NULL,
	`real` integer NOT NULL,
	`total` integer NOT NULL,
	`low_wh` integer,
	PRIMARY KEY(`fuel`, `day`)
);
--> statement-breakpoint
CREATE TABLE `energy_location` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`latitude` real NOT NULL,
	`longitude` real NOT NULL
);
--> statement-breakpoint
CREATE TABLE `energy_month_history` (
	`fuel` text NOT NULL,
	`month` text NOT NULL,
	`kwh` real NOT NULL,
	`cost_pence` integer,
	PRIMARY KEY(`fuel`, `month`)
);
--> statement-breakpoint
CREATE TABLE `energy_quote` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`electricity_unit_pence` real NOT NULL,
	`electricity_standing_pence` real NOT NULL,
	`gas_unit_pence` real NOT NULL,
	`gas_standing_pence` real NOT NULL,
	`fixed_until` text
);
--> statement-breakpoint
CREATE TABLE `energy_reading` (
	`fuel` text NOT NULL,
	`start` integer NOT NULL,
	`day` text NOT NULL,
	`wh` integer NOT NULL,
	PRIMARY KEY(`fuel`, `start`)
);
--> statement-breakpoint
CREATE INDEX `energy_reading_day_idx` ON `energy_reading` (`fuel`,`day`);--> statement-breakpoint
CREATE TABLE `energy_session` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` integer NOT NULL,
	`expires_at` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `energy_user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `energy_session_user_idx` ON `energy_session` (`user_id`);--> statement-breakpoint
CREATE TABLE `energy_sync_status` (
	`id` integer PRIMARY KEY NOT NULL,
	`last_run_at` text NOT NULL,
	`last_error` text
);
--> statement-breakpoint
CREATE TABLE `energy_tariff` (
	`fuel` text NOT NULL,
	`from` text NOT NULL,
	`unit_pence` real NOT NULL,
	`standing_pence` real NOT NULL,
	PRIMARY KEY(`fuel`, `from`)
);
--> statement-breakpoint
CREATE TABLE `energy_user` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `energy_user_email_unique` ON `energy_user` (`email`);--> statement-breakpoint
CREATE TABLE `energy_weather_day` (
	`day` text PRIMARY KEY NOT NULL,
	`mean_c` real NOT NULL
);
