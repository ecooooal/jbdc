PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `__new_designs` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`description` text,
	`category_id` text,
	`collection_id` text,
	`silhouette` text,
	`neckline` text,
	`sleeve_type` text,
	`garment_details` text,
	`size_range` text,
	`measurements` text,
	`construction_notes` text,
	`concept` text,
	`mood` text,
	`inspiration` text,
	`intended_feeling` text,
	`audience` text,
	`styling` text,
	`palette` text,
	`status` text NOT NULL,
	`search_text` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	CONSTRAINT `fk_designs_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`),
	CONSTRAINT `fk_designs_collection_id_collections_id_fk` FOREIGN KEY (`collection_id`) REFERENCES `collections`(`id`),
	CONSTRAINT "designs_status_check" CHECK("status" in ('concept', 'in_development', 'approved', 'produced', 'rejected'))
);
--> statement-breakpoint
INSERT INTO `__new_designs`(`id`, `name`, `description`, `category_id`, `collection_id`, `silhouette`, `neckline`, `sleeve_type`, `garment_details`, `size_range`, `measurements`, `construction_notes`, `concept`, `mood`, `inspiration`, `intended_feeling`, `audience`, `styling`, `palette`, `status`, `search_text`, `created_at`, `updated_at`, `deleted_at`) SELECT `id`, `name`, `description`, `category_id`, `collection_id`, `silhouette`, `neckline`, `sleeve_type`, `garment_details`, `size_range`, `measurements`, `construction_notes`, `concept`, `mood`, `inspiration`, `intended_feeling`, `audience`, `styling`, `palette`, `status`, `search_text`, `created_at`, `updated_at`, `deleted_at` FROM `designs`;--> statement-breakpoint
DROP TABLE `designs`;--> statement-breakpoint
ALTER TABLE `__new_designs` RENAME TO `designs`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `designs_status_idx` ON `designs` (`status`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `designs_collection_id_idx` ON `designs` (`collection_id`);