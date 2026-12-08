CREATE TABLE "character_votes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title_id" uuid NOT NULL,
	"episode_id" uuid,
	"person_id" text NOT NULL,
	"person_name" text NOT NULL,
	"character" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "character_votes_person_id" CHECK ("character_votes"."person_id" ~ '^[0-9]{1,12}$'),
	CONSTRAINT "character_votes_person_name" CHECK (char_length("character_votes"."person_name") between 1 and 200),
	CONSTRAINT "character_votes_character" CHECK ("character_votes"."character" is null or char_length("character_votes"."character") between 1 and 200)
);
--> statement-breakpoint
ALTER TABLE "character_votes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "item_reactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title_id" uuid NOT NULL,
	"episode_id" uuid,
	"reaction" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "item_reactions_reaction" CHECK ("item_reactions"."reaction" in ('chocado', 'emocionado', 'entretido', 'assustado', 'entediado', 'empolgado', 'confuso', 'tenso', 'triste', 'com_raiva'))
);
--> statement-breakpoint
ALTER TABLE "item_reactions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "character_votes" ADD CONSTRAINT "character_votes_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "character_votes" ADD CONSTRAINT "character_votes_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "character_votes" ADD CONSTRAINT "character_votes_episode_id_episodes_id_fk" FOREIGN KEY ("episode_id") REFERENCES "public"."episodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_reactions" ADD CONSTRAINT "item_reactions_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_reactions" ADD CONSTRAINT "item_reactions_title_id_titles_id_fk" FOREIGN KEY ("title_id") REFERENCES "public"."titles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_reactions" ADD CONSTRAINT "item_reactions_episode_id_episodes_id_fk" FOREIGN KEY ("episode_id") REFERENCES "public"."episodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "character_votes_user_movie_uidx" ON "character_votes" USING btree ("user_id","title_id") WHERE "character_votes"."episode_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "character_votes_user_episode_uidx" ON "character_votes" USING btree ("user_id","episode_id") WHERE "character_votes"."episode_id" is not null;--> statement-breakpoint
CREATE INDEX "character_votes_episode_idx" ON "character_votes" USING btree ("episode_id","person_id") WHERE "character_votes"."episode_id" is not null;--> statement-breakpoint
CREATE INDEX "character_votes_movie_idx" ON "character_votes" USING btree ("title_id","person_id") WHERE "character_votes"."episode_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "item_reactions_user_movie_uidx" ON "item_reactions" USING btree ("user_id","title_id","reaction") WHERE "item_reactions"."episode_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "item_reactions_user_episode_uidx" ON "item_reactions" USING btree ("user_id","episode_id","reaction") WHERE "item_reactions"."episode_id" is not null;--> statement-breakpoint
CREATE INDEX "item_reactions_episode_idx" ON "item_reactions" USING btree ("episode_id","reaction") WHERE "item_reactions"."episode_id" is not null;--> statement-breakpoint
CREATE INDEX "item_reactions_movie_idx" ON "item_reactions" USING btree ("title_id","reaction") WHERE "item_reactions"."episode_id" is null;--> statement-breakpoint
CREATE POLICY "character_votes_all_own" ON "character_votes" AS PERMISSIVE FOR ALL TO "authenticated" USING ("character_votes"."user_id" = (select app.current_user_id())) WITH CHECK ("character_votes"."user_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "item_reactions_all_own" ON "item_reactions" AS PERMISSIVE FOR ALL TO "authenticated" USING ("item_reactions"."user_id" = (select app.current_user_id())) WITH CHECK ("item_reactions"."user_id" = (select app.current_user_id()));
--> statement-breakpoint
-- Escrito à mão daqui para baixo (#614).

-- Grants (AGENTS.md, "Grants on new tables (#98)"): o app roda como
-- `authenticated`; só os comandos que o código usa (gravar, trocar o voto,
-- ler e apagar as próprias linhas). Sem `anon`.
grant select, insert, delete on table public.item_reactions to authenticated;
--> statement-breakpoint
grant select, insert, update, delete on table public.character_votes to authenticated;
--> statement-breakpoint
-- title_id sempre igual ao título do episódio (função da 0005, como em `ratings`).
create trigger item_reactions_set_title
before insert or update of episode_id, title_id on public.item_reactions
for each row execute function app.set_title_from_episode();
--> statement-breakpoint
create trigger character_votes_set_title
before insert or update of episode_id, title_id on public.character_votes
for each row execute function app.set_title_from_episode();
--> statement-breakpoint
create trigger character_votes_set_updated_at
before update on public.character_votes
for each row execute function app.set_updated_at();
--> statement-breakpoint
-- Desmarcar como visto apaga as reações e o voto do item (decisão do Renato,
-- 2026-12-08). Triggers, para valer em qualquer caminho que apague o progresso
-- ou o histórico (desmarcar, desfazer importação). Rodam com o papel de quem
-- apaga, que é o dono das linhas (RLS).
create or replace function app.drop_episode_reactions()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  delete from public.item_reactions
  where user_id = old.user_id and episode_id = old.episode_id;
  delete from public.character_votes
  where user_id = old.user_id and episode_id = old.episode_id;
  return old;
end;
$$;
--> statement-breakpoint
revoke execute on function app.drop_episode_reactions() from public;
--> statement-breakpoint
create trigger user_episode_progress_drop_reactions
after delete on public.user_episode_progress
for each row execute function app.drop_episode_reactions();
--> statement-breakpoint
-- Filme: só some quando não resta nenhum registro no histórico dele.
create or replace function app.drop_movie_reactions()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.episode_id is null and not exists (
    select 1 from public.watch_events w
    where w.user_id = old.user_id
      and w.title_id = old.title_id
      and w.episode_id is null
  ) then
    delete from public.item_reactions
    where user_id = old.user_id and title_id = old.title_id
      and episode_id is null;
    delete from public.character_votes
    where user_id = old.user_id and title_id = old.title_id
      and episode_id is null;
  end if;
  return old;
end;
$$;
--> statement-breakpoint
revoke execute on function app.drop_movie_reactions() from public;
--> statement-breakpoint
create trigger watch_events_drop_movie_reactions
after delete on public.watch_events
for each row execute function app.drop_movie_reactions();
--> statement-breakpoint
-- Contagens de todos os usuários para o item (`p_episode_id` nulo = filme),
-- só agregados: nunca quem reagiu. `item_reactions` só é legível pelo dono
-- (RLS); estas funções rodam com o papel do dono da tabela, como
-- app.title_rating_summary (0013). Só para quem entrou.
create or replace function app.item_reaction_counts(
  p_title_id uuid,
  p_episode_id uuid
)
returns table (reaction text, reactions_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select r.reaction, count(*)::integer
  from public.item_reactions r
  where r.title_id = p_title_id
    and r.episode_id is not distinct from p_episode_id
  group by r.reaction
$$;
--> statement-breakpoint
revoke execute on function app.item_reaction_counts(uuid, uuid) from public;
--> statement-breakpoint
grant execute on function app.item_reaction_counts(uuid, uuid) to authenticated;
--> statement-breakpoint
-- Votos por pessoa do elenco, do mais votado ao menos (empate por nome), no
-- máximo 20. O nome e o personagem mostrados são os do voto mais recente.
create or replace function app.item_character_vote_counts(
  p_title_id uuid,
  p_episode_id uuid
)
returns table (
  person_id text,
  person_name text,
  person_character text,
  votes_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select v.person_id,
         (array_agg(v.person_name order by v.updated_at desc))[1],
         (array_agg(v.character order by v.updated_at desc))[1],
         count(*)::integer
  from public.character_votes v
  where v.title_id = p_title_id
    and v.episode_id is not distinct from p_episode_id
  group by v.person_id
  order by count(*) desc, 2
  limit 20
$$;
--> statement-breakpoint
revoke execute on function app.item_character_vote_counts(uuid, uuid) from public;
--> statement-breakpoint
grant execute on function app.item_character_vote_counts(uuid, uuid) to authenticated;
