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
