CREATE TABLE "import_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"batch_id" uuid NOT NULL,
	"field" text NOT NULL,
	"title_id" uuid NOT NULL,
	"episode_id" uuid,
	"event_id" uuid,
	"prev_value" text,
	"new_value" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "import_changes_field" CHECK ("import_changes"."field" in ('status', 'progress_watched_at', 'event_watched_at', 'rating'))
);
--> statement-breakpoint
ALTER TABLE "import_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "import_changes" ADD CONSTRAINT "import_changes_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_changes" ADD CONSTRAINT "import_changes_batch_id_import_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."import_batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_changes" ADD CONSTRAINT "import_changes_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_changes" ADD CONSTRAINT "import_changes_episode_id_episodes_id_fk" FOREIGN KEY ("episode_id") REFERENCES "public"."episodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "import_changes_batch_idx" ON "import_changes" USING btree ("batch_id");--> statement-breakpoint
CREATE POLICY "import_changes_all_own" ON "import_changes" AS PERMISSIVE FOR ALL TO "authenticated" USING ("import_changes"."user_id" = (select app.current_user_id())) WITH CHECK ("import_changes"."user_id" = (select app.current_user_id()));--> statement-breakpoint
-- Grants (AGENTS.md, "Grants on new tables (#98)"): o app roda como
-- `authenticated`; só os comandos que o código usa (gravar o que o lote mudou,
-- ler e apagar ao desfazer). Sem `update` e sem `anon`.
grant select, insert, delete on table public.import_changes to authenticated;
