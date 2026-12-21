CREATE TABLE `sync_outbox` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`table_name` text NOT NULL,
	`row_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sync_outbox_row` ON `sync_outbox` (`table_name`,`row_id`);--> statement-breakpoint
CREATE TABLE `sync_state` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text
);--> statement-breakpoint
-- Sync: note every change to a synced table (see db/schema/sync.ts).
-- Delete, then insert: never INSERT OR REPLACE here, because a statement
-- with its own ON CONFLICT (like sync's upsert) would override it and fail.
CREATE TRIGGER `trips_outbox_insert` AFTER INSERT ON `trips`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'trips' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('trips', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `trips_outbox_update` AFTER UPDATE ON `trips`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'trips' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('trips', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `people_outbox_insert` AFTER INSERT ON `people`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'people' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('people', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `people_outbox_update` AFTER UPDATE ON `people`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'people' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('people', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `segments_outbox_insert` AFTER INSERT ON `segments`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'segments' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('segments', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `segments_outbox_update` AFTER UPDATE ON `segments`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'segments' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('segments', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `places_outbox_insert` AFTER INSERT ON `places`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'places' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('places', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `places_outbox_update` AFTER UPDATE ON `places`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'places' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('places', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `items_outbox_insert` AFTER INSERT ON `items`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'items' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('items', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `items_outbox_update` AFTER UPDATE ON `items`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'items' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('items', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `item_people_outbox_insert` AFTER INSERT ON `item_people`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'item_people' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('item_people', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `item_people_outbox_update` AFTER UPDATE ON `item_people`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'item_people' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('item_people', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `expenses_outbox_insert` AFTER INSERT ON `expenses`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'expenses' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('expenses', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `expenses_outbox_update` AFTER UPDATE ON `expenses`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'expenses' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('expenses', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `expense_shares_outbox_insert` AFTER INSERT ON `expense_shares`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'expense_shares' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('expense_shares', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `expense_shares_outbox_update` AFTER UPDATE ON `expense_shares`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'expense_shares' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('expense_shares', NEW.`id`);
END;
--> statement-breakpoint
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
--> statement-breakpoint
CREATE TRIGGER `settlements_outbox_insert` AFTER INSERT ON `settlements`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'settlements' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('settlements', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `settlements_outbox_update` AFTER UPDATE ON `settlements`
BEGIN
  DELETE FROM `sync_outbox` WHERE `table_name` = 'settlements' AND `row_id` = NEW.`id`;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('settlements', NEW.`id`);
END;
--> statement-breakpoint
-- Sync: the rows that exist now are not on the server yet. Deleted trips stay on the phone.
INSERT OR IGNORE INTO `sync_outbox` (`table_name`, `row_id`) SELECT 'trips', `id` FROM `trips` WHERE `deleted_at` IS NULL;
--> statement-breakpoint
INSERT OR IGNORE INTO `sync_outbox` (`table_name`, `row_id`) SELECT 'people', `id` FROM `people` WHERE `trip_id` IN (SELECT `id` FROM `trips` WHERE `deleted_at` IS NULL);
--> statement-breakpoint
INSERT OR IGNORE INTO `sync_outbox` (`table_name`, `row_id`) SELECT 'segments', `id` FROM `segments` WHERE `trip_id` IN (SELECT `id` FROM `trips` WHERE `deleted_at` IS NULL);
--> statement-breakpoint
INSERT OR IGNORE INTO `sync_outbox` (`table_name`, `row_id`) SELECT 'places', `id` FROM `places` WHERE `trip_id` IN (SELECT `id` FROM `trips` WHERE `deleted_at` IS NULL);
--> statement-breakpoint
INSERT OR IGNORE INTO `sync_outbox` (`table_name`, `row_id`) SELECT 'items', `id` FROM `items` WHERE `trip_id` IN (SELECT `id` FROM `trips` WHERE `deleted_at` IS NULL);
--> statement-breakpoint
INSERT OR IGNORE INTO `sync_outbox` (`table_name`, `row_id`) SELECT 'item_people', `id` FROM `item_people` WHERE `item_id` IN (SELECT `id` FROM `items` WHERE `trip_id` IN (SELECT `id` FROM `trips` WHERE `deleted_at` IS NULL));
--> statement-breakpoint
INSERT OR IGNORE INTO `sync_outbox` (`table_name`, `row_id`) SELECT 'expenses', `id` FROM `expenses` WHERE `trip_id` IN (SELECT `id` FROM `trips` WHERE `deleted_at` IS NULL);
--> statement-breakpoint
INSERT OR IGNORE INTO `sync_outbox` (`table_name`, `row_id`) SELECT 'expense_shares', `id` FROM `expense_shares` WHERE `expense_id` IN (SELECT `id` FROM `expenses` WHERE `trip_id` IN (SELECT `id` FROM `trips` WHERE `deleted_at` IS NULL));
--> statement-breakpoint
INSERT OR IGNORE INTO `sync_outbox` (`table_name`, `row_id`) SELECT 'photos', `id` FROM `photos` WHERE `trip_id` IN (SELECT `id` FROM `trips` WHERE `deleted_at` IS NULL);
--> statement-breakpoint
INSERT OR IGNORE INTO `sync_outbox` (`table_name`, `row_id`) SELECT 'settlements', `id` FROM `settlements` WHERE `trip_id` IN (SELECT `id` FROM `trips` WHERE `deleted_at` IS NULL);
