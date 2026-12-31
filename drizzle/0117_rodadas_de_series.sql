-- Rodadas de reassistir uma série (#91). Só acrescenta uma tabela, sem código
-- que a use ainda, e recria app.clear_my_history com a mesma assinatura para
-- apagar as rodadas. As partes abaixo das policies são manuais.
CREATE TABLE "series_rounds" (
	"user_id" uuid NOT NULL,
	"title_id" uuid NOT NULL,
	"number" smallint NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "series_rounds_user_id_title_id_number_pk" PRIMARY KEY("user_id","title_id","number"),
	CONSTRAINT "series_rounds_number" CHECK ("series_rounds"."number" >= 2)
);
--> statement-breakpoint
ALTER TABLE "series_rounds" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "series_rounds" ADD CONSTRAINT "series_rounds_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "series_rounds" ADD CONSTRAINT "series_rounds_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "series_rounds_select_own" ON "series_rounds" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("series_rounds"."user_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "series_rounds_insert_own" ON "series_rounds" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("series_rounds"."user_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "series_rounds_delete_own" ON "series_rounds" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("series_rounds"."user_id" = (select app.current_user_id()));
--> statement-breakpoint
-- Supabase não concede privilégios em tabela nova. Sem UPDATE: a rodada é
-- criada uma vez e só pode ser apagada.
revoke all on table public.series_rounds from anon, authenticated;
--> statement-breakpoint
grant select, insert, delete on table public.series_rounds to authenticated;
--> statement-breakpoint
-- Conta banida não age (0091).
create trigger series_rounds_block_banned
  before insert on public.series_rounds
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
-- "Apagar meu histórico" também apaga as rodadas.
create or replace function app.clear_my_history()
returns table (
  titles integer,
  watched integer,
  ratings integer,
  reactions integer,
  character_votes integer,
  imports integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  n_titles integer;
  n_progress integer;
  n_events integer;
  n_ratings integer;
  n_reactions integer;
  n_votes integer;
  n_batches integer;
begin
  if v_user is null then
    raise exception 'clear_my_history exige um usuário autenticado'
      using errcode = '28000';
  end if;

  delete from public.character_votes where user_id = v_user;
  get diagnostics n_votes = row_count;
  delete from public.item_reactions where user_id = v_user;
  get diagnostics n_reactions = row_count;

  delete from public.rating_comparisons where user_id = v_user;
  delete from public.ratings where user_id = v_user;
  get diagnostics n_ratings = row_count;

  delete from public.user_episode_progress where user_id = v_user;
  get diagnostics n_progress = row_count;
  delete from public.watch_events where user_id = v_user;
  get diagnostics n_events = row_count;

  delete from public.rewatch_teams where user_id = v_user;
  delete from public.series_rounds where user_id = v_user;

  delete from public.import_changes where user_id = v_user;
  delete from public.import_unmatched where user_id = v_user;
  delete from public.import_metrics where user_id = v_user;

  delete from public.user_titles where user_id = v_user;
  get diagnostics n_titles = row_count;

  delete from public.import_batches where user_id = v_user;
  get diagnostics n_batches = row_count;

  return query select n_titles, n_progress + n_events, n_ratings, n_reactions,
    n_votes, n_batches;
end;
$$;
