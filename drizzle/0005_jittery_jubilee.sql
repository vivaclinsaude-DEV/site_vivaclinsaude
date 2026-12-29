CREATE TABLE `privacy_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`protocol` text NOT NULL,
	`request_type` text NOT NULL,
	`full_name` text NOT NULL,
	`email` text NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`message` text NOT NULL,
	`status` text DEFAULT 'Recebida' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`resolved_by` integer,
	FOREIGN KEY (`resolved_by`) REFERENCES `auth_users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `privacy_requests_protocol_unique` ON `privacy_requests` (`protocol`);--> statement-breakpoint
CREATE INDEX `privacy_requests_status_created_idx` ON `privacy_requests` (`status`,`created_at`);
