CREATE TABLE `photo_trash` (
	`path` text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE `expenses` ADD `storage_path` text;--> statement-breakpoint
ALTER TABLE `photos` ADD `storage_path` text;