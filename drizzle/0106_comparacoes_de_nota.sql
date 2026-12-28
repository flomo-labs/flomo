-- Comparações da nota por comparação (#1104). Só acrescenta uma tabela, sem
-- código que a use ainda, e recria app.clear_my_history com a mesma assinatura
-- para apagar as comparações. As partes abaixo das policies são manuais.
CREATE TABLE "rating_comparisons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"title_id" uuid NOT NULL,
	"episode_id" uuid,
	"other_title_id" uuid NOT NULL,
	"other_episode_id" uuid,
	"other_half_stars" smallint NOT NULL,
	"answer" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rating_comparisons_session_other_uq" UNIQUE NULLS NOT DISTINCT("user_id","session_id","other_title_id","other_episode_id"),
	CONSTRAINT "rating_comparisons_answer" CHECK ("rating_comparisons"."answer" in ('subject', 'other', 'same', 'skip')),
	CONSTRAINT "rating_comparisons_other_half_stars" CHECK ("rating_comparisons"."other_half_stars" between 1 and 10),
	CONSTRAINT "rating_comparisons_same_kind" CHECK (("rating_comparisons"."episode_id" is null) = ("rating_comparisons"."other_episode_id" is null)),
	CONSTRAINT "rating_comparisons_not_self" CHECK (("rating_comparisons"."title_id", "rating_comparisons"."episode_id") is distinct from ("rating_comparisons"."other_title_id", "rating_comparisons"."other_episode_id"))
);
--> statement-breakpoint
ALTER TABLE "rating_comparisons" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rating_comparisons" ADD CONSTRAINT "rating_comparisons_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rating_comparisons" ADD CONSTRAINT "rating_comparisons_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rating_comparisons" ADD CONSTRAINT "rating_comparisons_episode_id_episodes_id_fk" FOREIGN KEY ("episode_id") REFERENCES "public"."episodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rating_comparisons" ADD CONSTRAINT "rating_comparisons_other_title_id_titles_id_fk" FOREIGN KEY ("other_title_id") REFERENCES "public"."titles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rating_comparisons" ADD CONSTRAINT "rating_comparisons_other_episode_id_episodes_id_fk" FOREIGN KEY ("other_episode_id") REFERENCES "public"."episodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "rating_comparisons_select_own" ON "rating_comparisons" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("rating_comparisons"."user_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "rating_comparisons_insert_own" ON "rating_comparisons" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("rating_comparisons"."user_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "rating_comparisons_delete_own" ON "rating_comparisons" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("rating_comparisons"."user_id" = (select app.current_user_id()));
--> statement-breakpoint
-- Supabase não concede privilégios em tabela nova. Sem UPDATE: a resposta é
-- gravada uma vez e só pode ser apagada.
revoke all on table public.rating_comparisons from anon, authenticated;
--> statement-breakpoint
grant select, insert, delete on table public.rating_comparisons to authenticated;
--> statement-breakpoint
-- "Apagar meu histórico" também apaga as comparações.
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
