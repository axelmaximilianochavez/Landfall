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
-- Sync: note every change to a synced table, unless it came from the server.
CREATE TRIGGER `trips_outbox_insert` AFTER INSERT ON `trips`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('trips', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `trips_outbox_update` AFTER UPDATE ON `trips`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('trips', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `people_outbox_insert` AFTER INSERT ON `people`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('people', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `people_outbox_update` AFTER UPDATE ON `people`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('people', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `segments_outbox_insert` AFTER INSERT ON `segments`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('segments', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `segments_outbox_update` AFTER UPDATE ON `segments`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('segments', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `places_outbox_insert` AFTER INSERT ON `places`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('places', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `places_outbox_update` AFTER UPDATE ON `places`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('places', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `items_outbox_insert` AFTER INSERT ON `items`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('items', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `items_outbox_update` AFTER UPDATE ON `items`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('items', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `item_people_outbox_insert` AFTER INSERT ON `item_people`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('item_people', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `item_people_outbox_update` AFTER UPDATE ON `item_people`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('item_people', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `expenses_outbox_insert` AFTER INSERT ON `expenses`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('expenses', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `expenses_outbox_update` AFTER UPDATE ON `expenses`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('expenses', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `expense_shares_outbox_insert` AFTER INSERT ON `expense_shares`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('expense_shares', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `expense_shares_outbox_update` AFTER UPDATE ON `expense_shares`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('expense_shares', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `photos_outbox_insert` AFTER INSERT ON `photos`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('photos', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `photos_outbox_update` AFTER UPDATE ON `photos`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('photos', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `settlements_outbox_insert` AFTER INSERT ON `settlements`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('settlements', NEW.`id`);
END;
--> statement-breakpoint
CREATE TRIGGER `settlements_outbox_update` AFTER UPDATE ON `settlements`
WHEN NOT EXISTS (SELECT 1 FROM `sync_state` WHERE `key` = 'applying_remote')
BEGIN
  INSERT OR REPLACE INTO `sync_outbox` (`table_name`, `row_id`) VALUES ('settlements', NEW.`id`);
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
