ALTER TABLE "import_unmatched" ADD COLUMN "watched_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD COLUMN "watched_at_precision" text;--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD COLUMN "rating_half_stars" smallint;--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD COLUMN "watched" boolean;--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD COLUMN "watchlist" boolean;--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD COLUMN "series_state" text;--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD COLUMN "candidates" jsonb;--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD COLUMN "preselected" jsonb;--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD CONSTRAINT "import_unmatched_precision" CHECK ("import_unmatched"."watched_at_precision" is null or "import_unmatched"."watched_at_precision" in ('exact', 'day', 'unknown'));--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD CONSTRAINT "import_unmatched_precision_matches_date" CHECK ("import_unmatched"."watched_at_precision" is null or ("import_unmatched"."watched_at" is null) = ("import_unmatched"."watched_at_precision" = 'unknown'));--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD CONSTRAINT "import_unmatched_rating" CHECK ("import_unmatched"."rating_half_stars" is null or "import_unmatched"."rating_half_stars" between 1 and 10);--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD CONSTRAINT "import_unmatched_series_state" CHECK ("import_unmatched"."series_state" is null or "import_unmatched"."series_state" in ('watchlist', 'paused', 'dropped'));--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD CONSTRAINT "import_unmatched_candidates" CHECK (("import_unmatched"."candidates" is null or jsonb_typeof("import_unmatched"."candidates") = 'array') and ("import_unmatched"."preselected" is null or jsonb_typeof("import_unmatched"."preselected") = 'object'));