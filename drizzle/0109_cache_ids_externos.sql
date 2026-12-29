CREATE TABLE "external_id_lookups" (
	"source" text NOT NULL,
	"external_id" text NOT NULL,
	"match" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "external_id_lookups_source_external_id_pk" PRIMARY KEY("source","external_id"),
	CONSTRAINT "external_id_lookups_source" CHECK ("external_id_lookups"."source" in ('tvdb_id', 'imdb_id'))
);
--> statement-breakpoint
ALTER TABLE "external_id_lookups" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "external_id_lookups_all_flomo_app" ON "external_id_lookups" AS PERMISSIVE FOR ALL TO "flomo_app" USING (true) WITH CHECK (true);
--> statement-breakpoint
-- Privilégios (#98): só o app lê e grava. Visitante e usuário logado não têm
-- acesso, porque nenhuma consulta feita em nome deles passa por aqui.
revoke all on table public.external_id_lookups from anon, authenticated;
--> statement-breakpoint
grant select, insert, update on table public.external_id_lookups to flomo_app;
