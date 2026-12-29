CREATE TABLE IF NOT EXISTS `auth_users` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `username` text NOT NULL,
  `display_name` text NOT NULL,
  `role` text NOT NULL,
  `active` integer DEFAULT true NOT NULL,
  `password_hash` text NOT NULL,
  `password_salt` text NOT NULL,
  `must_change_password` integer DEFAULT true NOT NULL,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `auth_users_username_unique`
  ON `auth_users` (`username`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `auth_sessions` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` integer NOT NULL,
  `expires_at` integer NOT NULL,
  `created_at` integer NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `auth_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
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
CREATE TABLE IF NOT EXISTS `first_access_codes` (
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
UPDATE `clinic_state`
SET `updated_by` = NULL
WHERE `updated_by` IN (
  SELECT `id`
  FROM `auth_users`
  WHERE `username` IN ('gerente', 'recepcao', 'danielle', 'juliana', 'carlos', 'marina')
);
--> statement-breakpoint
DELETE FROM `auth_users`
WHERE `username` IN ('gerente', 'recepcao', 'danielle', 'juliana', 'carlos', 'marina');
