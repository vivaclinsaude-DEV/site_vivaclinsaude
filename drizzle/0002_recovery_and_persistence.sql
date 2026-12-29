CREATE TABLE IF NOT EXISTS `password_recovery_codes` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` integer NOT NULL,
  `code_hash` text NOT NULL,
  `expires_at` integer NOT NULL,
  `attempts` integer DEFAULT 0 NOT NULL,
  `used_at` integer,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `auth_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `clinic_state` (
  `state_key` text PRIMARY KEY NOT NULL,
  `payload` text NOT NULL,
  `updated_at` text NOT NULL,
  `updated_by` integer,
  FOREIGN KEY (`updated_by`) REFERENCES `auth_users`(`id`) ON UPDATE no action ON DELETE no action
);
