DROP INDEX `note_userId_idx`;--> statement-breakpoint
CREATE INDEX `note_user_created_id_idx` ON `note` (`user_id`,`created_at`,`id`);