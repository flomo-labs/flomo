CREATE TABLE "title_genre_corrections" (
	"title_id" uuid NOT NULL,
	"genre_id" uuid NOT NULL,
	"action" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "title_genre_corrections_title_id_genre_id_pk" PRIMARY KEY("title_id","genre_id"),
	CONSTRAINT "title_genre_corrections_action" CHECK ("title_genre_corrections"."action" in ('add', 'remove'))
);
--> statement-breakpoint
ALTER TABLE "title_genre_corrections" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "title_genre_corrections" ADD CONSTRAINT "title_genre_corrections_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "title_genre_corrections" ADD CONSTRAINT "title_genre_corrections_genre_id_genres_id_fk" FOREIGN KEY ("genre_id") REFERENCES "public"."genres"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "title_genre_corrections_genre_id_idx" ON "title_genre_corrections" USING btree ("genre_id");--> statement-breakpoint
CREATE POLICY "title_genre_corrections_select_authenticated" ON "title_genre_corrections" AS PERMISSIVE FOR SELECT TO "authenticated" USING (true);--> statement-breakpoint
CREATE POLICY "title_genre_corrections_select_flomo_app" ON "title_genre_corrections" AS PERMISSIVE FOR SELECT TO "flomo_app" USING (true);--> statement-breakpoint
CREATE POLICY "title_genre_corrections_admin_insert" ON "title_genre_corrections" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select app.is_admin()));--> statement-breakpoint
CREATE POLICY "title_genre_corrections_admin_update" ON "title_genre_corrections" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select app.is_admin())) WITH CHECK ((select app.is_admin()));--> statement-breakpoint
CREATE POLICY "title_genre_corrections_admin_delete" ON "title_genre_corrections" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((select app.is_admin()));
--> statement-breakpoint
-- Privilégios (#98): quem está logado lê e, pela policy, só admin escreve. O
-- app lê para montar a página do título. Visitante não tem acesso direto.
revoke all on table public.title_genre_corrections from anon;
--> statement-breakpoint
grant select, insert, update, delete on table public.title_genre_corrections to authenticated;
--> statement-breakpoint
grant select on table public.title_genre_corrections to flomo_app;
--> statement-breakpoint
create trigger title_genre_corrections_set_updated_at
before update on public.title_genre_corrections
for each row execute function app.set_updated_at();
--> statement-breakpoint
-- Os gêneros das Estatísticas (0080) passam a considerar as correções. Com a
-- tabela vazia o resultado é o mesmo de antes.
create or replace function app.stats_genres(
  p_bucket text,
  p_from date,
  p_to date
)
returns table (
  source_group text,
  is_movie boolean,
  genre_id uuid,
  genre_name text,
  total integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    ev.source_group,
    ev.is_movie,
    g.id,
    g.name,
    count(distinct ev.title_id)::integer
  from app.stats_events(p_bucket) ev
  join lateral (
    (
      select tg.genre_id from public.title_genres tg
      where tg.title_id = ev.title_id
      union
      select c.genre_id from public.title_genre_corrections c
      where c.title_id = ev.title_id and c.action = 'add'
    )
    except
    select c.genre_id from public.title_genre_corrections c
    where c.title_id = ev.title_id and c.action = 'remove'
  ) eg on true
  join public.genres g on g.id = eg.genre_id
  where ev.fits
    and (p_from is null or ev.bucket_start >= date_trunc(p_bucket, p_from)::date)
    and (p_to is null or ev.bucket_start <= p_to)
  group by ev.source_group, ev.is_movie, g.id, g.name
  order by ev.source_group, ev.is_movie, 5 desc, g.name
$$;
