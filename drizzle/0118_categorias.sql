CREATE TABLE "title_category_corrections" (
	"title_id" uuid PRIMARY KEY NOT NULL,
	"category" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "title_category_corrections_category" CHECK ("title_category_corrections"."category" in ('movie', 'series', 'soap_opera', 'anime', 'tv_show', 'documentary'))
);
--> statement-breakpoint
ALTER TABLE "title_category_corrections" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "titles" ADD COLUMN "category" text;--> statement-breakpoint
ALTER TABLE "title_category_corrections" ADD CONSTRAINT "title_category_corrections_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "titles" ADD CONSTRAINT "titles_category" CHECK ("titles"."category" is null or "titles"."category" in ('movie', 'series', 'soap_opera', 'anime', 'tv_show', 'documentary'));--> statement-breakpoint
CREATE POLICY "title_category_corrections_select_authenticated" ON "title_category_corrections" AS PERMISSIVE FOR SELECT TO "authenticated" USING (true);--> statement-breakpoint
CREATE POLICY "title_category_corrections_select_flomo_app" ON "title_category_corrections" AS PERMISSIVE FOR SELECT TO "flomo_app" USING (true);--> statement-breakpoint
CREATE POLICY "title_category_corrections_admin_insert" ON "title_category_corrections" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select app.is_admin()));--> statement-breakpoint
CREATE POLICY "title_category_corrections_admin_update" ON "title_category_corrections" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select app.is_admin())) WITH CHECK ((select app.is_admin()));--> statement-breakpoint
CREATE POLICY "title_category_corrections_admin_delete" ON "title_category_corrections" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((select app.is_admin()));
--> statement-breakpoint
-- Privilégios (#98): quem está logado lê e, pela policy, só admin escreve. O
-- app lê para montar a página do título. Visitante não tem acesso direto.
revoke all on table public.title_category_corrections from anon;
--> statement-breakpoint
grant select, insert, update, delete on table public.title_category_corrections to authenticated;
--> statement-breakpoint
grant select on table public.title_category_corrections to flomo_app;
--> statement-breakpoint
create trigger title_category_corrections_set_updated_at
before update on public.title_category_corrections
for each row execute function app.set_updated_at();
