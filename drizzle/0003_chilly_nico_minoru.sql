CREATE TABLE `photos` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	`updated_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	`deleted_at` integer,
	`trip_id` text NOT NULL,
	`item_id` text NOT NULL,
	`asset_id` text,
	`uri` text NOT NULL,
	`title` text,
	`lat` real,
	`lng` real,
	`location_label` text,
	`taken_at` integer NOT NULL,
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `photos_item_idx` ON `photos` (`item_id`,`taken_at`);