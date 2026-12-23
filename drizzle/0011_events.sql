PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	`updated_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	`deleted_at` integer,
	`trip_id` text NOT NULL,
	`item_id` text,
	`asset_id` text,
	`uri` text NOT NULL,
	`storage_path` text,
	`title` text,
	`lat` real,
	`lng` real,
	`location_label` text,
	`taken_at` integer NOT NULL,
	FOREIGN KEY (`trip_id`) REFERENCES `trips`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`item_id`) REFERENCES `items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_photos`("id", "created_at", "updated_at", "deleted_at", "trip_id", "item_id", "asset_id", "uri", "storage_path", "title", "lat", "lng", "location_label", "taken_at") SELECT "id", "created_at", "updated_at", "deleted_at", "trip_id", "item_id", "asset_id", "uri", "storage_path", "title", "lat", "lng", "location_label", "taken_at" FROM `photos`;--> statement-breakpoint
DROP TABLE `photos`;--> statement-breakpoint
ALTER TABLE `__new_photos` RENAME TO `photos`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `photos_item_idx` ON `photos` (`item_id`,`taken_at`);--> statement-breakpoint
ALTER TABLE `trips` ADD `kind` text DEFAULT 'trip' NOT NULL;--> statement-breakpoint
ALTER TABLE `trips` ADD `has_timeline` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `trips` ADD `has_expenses` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `trips` ADD `has_photos` integer DEFAULT true NOT NULL;--> statement-breakpoint
-- The old photos table took its triggers with it. Without them no photo would sync. Same as 0006.
CREATE TRIGGER `photos_outbox_insert` AFTER INSERT ON `photos`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'photos' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('photos', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `photos_outbox_update` AFTER UPDATE ON `photos`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'photos' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('photos', NEW.`id`);
END;
