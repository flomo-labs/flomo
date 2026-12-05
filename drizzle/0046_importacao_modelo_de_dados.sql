CREATE TABLE "import_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"source" text NOT NULL,
	"file_format" text NOT NULL,
	"status" text DEFAULT 'applying' NOT NULL,
	"imported_count" integer DEFAULT 0 NOT NULL,
	"merged_count" integer DEFAULT 0 NOT NULL,
	"ignored_count" integer DEFAULT 0 NOT NULL,
	"unmatched_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"undone_at" timestamp with time zone,
	CONSTRAINT "import_batches_source" CHECK ("import_batches"."source" in ('tvtime', 'letterboxd', 'trakt', 'csv')),
	CONSTRAINT "import_batches_status" CHECK ("import_batches"."status" in ('applying', 'applied', 'undone', 'failed')),
	CONSTRAINT "import_batches_file_format" CHECK (char_length("import_batches"."file_format") between 1 and 40),
	CONSTRAINT "import_batches_undone_at" CHECK (("import_batches"."status" = 'undone') = ("import_batches"."undone_at" is not null)),
	CONSTRAINT "import_batches_counts" CHECK ("import_batches"."imported_count" >= 0 and "import_batches"."merged_count" >= 0 and "import_batches"."ignored_count" >= 0 and "import_batches"."unmatched_count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "import_batches" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "import_unmatched" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"batch_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"raw_title" text NOT NULL,
	"year" smallint,
	"season_number" smallint,
	"episode_number" integer,
	"reason" text NOT NULL,
	"resolution" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "import_unmatched_kind" CHECK ("import_unmatched"."kind" in ('series', 'episode', 'movie')),
	CONSTRAINT "import_unmatched_reason" CHECK ("import_unmatched"."reason" in ('no_match', 'ambiguous', 'invalid')),
	CONSTRAINT "import_unmatched_resolution" CHECK ("import_unmatched"."resolution" in ('pending', 'confirmed', 'ignored')),
	CONSTRAINT "import_unmatched_raw_title" CHECK (char_length("import_unmatched"."raw_title") between 1 and 300),
	CONSTRAINT "import_unmatched_numbers" CHECK (("import_unmatched"."season_number" is null or "import_unmatched"."season_number" >= 0) and ("import_unmatched"."episode_number" is null or "import_unmatched"."episode_number" >= 0)),
	CONSTRAINT "import_unmatched_year" CHECK ("import_unmatched"."year" is null or "import_unmatched"."year" between 1870 and 2200)
);
--> statement-breakpoint
ALTER TABLE "import_unmatched" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_episode_progress" ADD COLUMN "import_batch_id" uuid;--> statement-breakpoint
ALTER TABLE "user_titles" ADD COLUMN "import_batch_id" uuid;--> statement-breakpoint
ALTER TABLE "watch_events" ADD COLUMN "import_batch_id" uuid;--> statement-breakpoint
ALTER TABLE "watch_events" ADD COLUMN "external_ref" text;--> statement-breakpoint
ALTER TABLE "import_batches" ADD CONSTRAINT "import_batches_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD CONSTRAINT "import_unmatched_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_unmatched" ADD CONSTRAINT "import_unmatched_batch_id_import_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."import_batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "import_batches_user_created_idx" ON "import_batches" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "import_unmatched_batch_idx" ON "import_unmatched" USING btree ("batch_id");--> statement-breakpoint
CREATE INDEX "import_unmatched_user_batch_idx" ON "import_unmatched" USING btree ("user_id","batch_id","resolution");--> statement-breakpoint
ALTER TABLE "user_episode_progress" ADD CONSTRAINT "user_episode_progress_import_batch_id_import_batches_id_fk" FOREIGN KEY ("import_batch_id") REFERENCES "public"."import_batches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_titles" ADD CONSTRAINT "user_titles_import_batch_id_import_batches_id_fk" FOREIGN KEY ("import_batch_id") REFERENCES "public"."import_batches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch_events" ADD CONSTRAINT "watch_events_import_batch_id_import_batches_id_fk" FOREIGN KEY ("import_batch_id") REFERENCES "public"."import_batches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "user_episode_progress_import_batch_idx" ON "user_episode_progress" USING btree ("import_batch_id") WHERE "user_episode_progress"."import_batch_id" is not null;--> statement-breakpoint
CREATE INDEX "user_titles_import_batch_idx" ON "user_titles" USING btree ("import_batch_id") WHERE "user_titles"."import_batch_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "watch_events_user_external_ref_uniq" ON "watch_events" USING btree ("user_id","external_ref") WHERE "watch_events"."external_ref" is not null;--> statement-breakpoint
CREATE INDEX "watch_events_import_batch_idx" ON "watch_events" USING btree ("import_batch_id") WHERE "watch_events"."import_batch_id" is not null;--> statement-breakpoint
ALTER TABLE "watch_events" ADD CONSTRAINT "watch_events_external_ref" CHECK ("watch_events"."external_ref" is null or char_length("watch_events"."external_ref") between 1 and 120);--> statement-breakpoint
CREATE POLICY "import_batches_all_own" ON "import_batches" AS PERMISSIVE FOR ALL TO "authenticated" USING ("import_batches"."user_id" = (select app.current_user_id())) WITH CHECK ("import_batches"."user_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "import_unmatched_all_own" ON "import_unmatched" AS PERMISSIVE FOR ALL TO "authenticated" USING ("import_unmatched"."user_id" = (select app.current_user_id())) WITH CHECK ("import_unmatched"."user_id" = (select app.current_user_id()));--> statement-breakpoint
-- Grants (AGENTS.md, "Grants on new tables (#98)"): o app roda como
-- `authenticated`; só os comandos que o código usa. Lote não se apaga (é
-- marcado como desfeito, o que mantém o vínculo dos registros com ele), então
-- sem `delete` em `import_batches`. Sem `anon`: visitante não importa. As
-- colunas novas das tabelas existentes herdam os grants delas.
grant select, insert, update on table public.import_batches to authenticated;--> statement-breakpoint
grant select, insert, update, delete on table public.import_unmatched to authenticated;
