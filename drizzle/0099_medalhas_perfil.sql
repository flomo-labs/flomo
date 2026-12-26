-- Medalhas do perfil (#1030, #1041). Só acrescenta uma tabela e duas funções;
-- compatível com o código em produção. As partes depois da chave estrangeira
-- foram escritas à mão.
--
CREATE TABLE "rewatch_teams" (
	"user_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"team" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rewatch_teams_user_id_year_pk" PRIMARY KEY("user_id","year"),
	CONSTRAINT "rewatch_teams_year_valid" CHECK ("rewatch_teams"."year" >= 2026),
	CONSTRAINT "rewatch_teams_team_format" CHECK ("rewatch_teams"."team" ~ '^[a-z-]{1,30}$')
);
--> statement-breakpoint
ALTER TABLE "rewatch_teams" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "rewatch_teams" ADD CONSTRAINT "rewatch_teams_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- Só as duas funções abaixo (security definer) leem e gravam a tabela; o
-- cliente não tem privilégio nenhum nela, nem policy.
revoke all on table public.rewatch_teams from authenticated, anon;
--> statement-breakpoint
-- app.record_rewatch_team: guarda o time do Rewatch de quem está logado no
-- ano `p_year`. `p_team` nulo apaga o registro (o histórico mudou e não há
-- mais time). Regravar o mesmo time não muda a linha. A temporada é conferida
-- no app (`src/domain/recap/season.ts`), que só chama esta função dentro dela.
create function app.record_rewatch_team(p_year integer, p_team text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
begin
  if v_user is null then
    return;
  end if;
  if p_team is null then
    delete from public.rewatch_teams t
    where t.user_id = v_user and t.year = p_year;
  else
    insert into public.rewatch_teams as t (user_id, year, team)
    values (v_user, p_year, p_team)
    on conflict (user_id, year) do update
      set team = excluded.team, updated_at = now()
      where t.team <> excluded.team;
  end if;
end
$$;
--> statement-breakpoint
revoke all on function app.record_rewatch_team(integer, text) from public, anon;
--> statement-breakpoint
grant execute on function app.record_rewatch_team(integer, text) to authenticated;
--> statement-breakpoint
-- app.profile_medals: o que as medalhas do perfil `p_profile_id` precisam (a
-- data de criação da conta e os times por ano), com a mesma visibilidade da bio
-- (`app.profile_card`): o próprio dono sempre; os outros só se não há bloqueio
-- em nenhum sentido e o perfil é público ou quem olha segue com vínculo
-- aceito. Caso contrário não devolve linha nenhuma, sem dizer o motivo.
create function app.profile_medals(p_profile_id uuid)
returns table (joined_at timestamptz, teams jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.created_at,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object('year', t.year, 'team', t.team) order by t.year
        )
        from public.rewatch_teams t
        where t.user_id = p.id
      ),
      '[]'::jsonb
    )
  from public.profiles p
  where p.id = p_profile_id
    and app.current_user_id() is not null
    and (
      p.id = app.current_user_id()
      or (
        not exists (
          select 1 from public.blocks b
          where (b.blocker_id = app.current_user_id() and b.blocked_id = p.id)
             or (b.blocker_id = p.id and b.blocked_id = app.current_user_id())
        )
        and (
          not p.is_private
          or exists (
            select 1 from public.follows f
            where f.follower_id = app.current_user_id()
              and f.followee_id = p.id
              and f.status = 'accepted'
          )
        )
      )
    )
$$;
--> statement-breakpoint
revoke all on function app.profile_medals(uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.profile_medals(uuid) to authenticated;
--> statement-breakpoint
-- Apagar meu histórico (#877) passa a apagar também o time do Rewatch, que sai
-- do histórico. Mesma assinatura e mesmas contagens da 0086, então os grants
-- continuam valendo.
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
