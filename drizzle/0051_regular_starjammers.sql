CREATE TABLE "import_metrics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"action" text NOT NULL,
	"items" integer NOT NULL,
	"cpu_ms" integer NOT NULL,
	"wall_ms" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "import_metrics_action" CHECK ("import_metrics"."action" in ('match', 'preview', 'apply'))
);
--> statement-breakpoint
ALTER TABLE "import_metrics" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "import_metrics" ADD CONSTRAINT "import_metrics_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "import_metrics_created_idx" ON "import_metrics" USING btree ("created_at");--> statement-breakpoint
CREATE POLICY "import_metrics_all_own" ON "import_metrics" AS PERMISSIVE FOR ALL TO "authenticated" USING ("import_metrics"."user_id" = (select app.current_user_id())) WITH CHECK ("import_metrics"."user_id" = (select app.current_user_id()));--> statement-breakpoint
-- Grants (AGENTS.md, "Grants on new tables (#98)"): o app roda como
-- `authenticated` e só grava a medição da própria chamada. Sem update, delete
-- nem `anon`; a leitura agregada é feita por quem administra o banco.
grant insert on table public.import_metrics to authenticated;
