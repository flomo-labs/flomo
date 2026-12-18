CREATE TABLE "feature_idea_votes" (
	"idea_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feature_idea_votes_idea_id_user_id_pk" PRIMARY KEY("idea_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "feature_idea_votes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "feature_ideas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"author_id" uuid,
	"title" text NOT NULL,
	"title_key" text NOT NULL,
	"description" text,
	"status" text DEFAULT 'pending_review' NOT NULL,
	"origin" text DEFAULT 'community' NOT NULL,
	"progress" integer,
	"decline_reason" text,
	"merged_into_id" uuid,
	"vote_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status_changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"shipped_at" timestamp with time zone,
	CONSTRAINT "feature_ideas_title_length" CHECK (char_length("feature_ideas"."title") between 5 and 80),
	CONSTRAINT "feature_ideas_description_length" CHECK ("feature_ideas"."description" is null or char_length("feature_ideas"."description") between 1 and 500),
	CONSTRAINT "feature_ideas_no_links" CHECK ("feature_ideas"."title" !~* '(https?://|www\.)' and coalesce("feature_ideas"."description", '') !~* '(https?://|www\.)'),
	CONSTRAINT "feature_ideas_status" CHECK ("feature_ideas"."status" in ('pending_review', 'open', 'exploring', 'planned', 'in_development', 'shipped', 'declined', 'merged')),
	CONSTRAINT "feature_ideas_origin" CHECK ("feature_ideas"."origin" in ('community', 'team')),
	CONSTRAINT "feature_ideas_progress" CHECK ("feature_ideas"."progress" is null or ("feature_ideas"."progress" between 0 and 100 and "feature_ideas"."status" = 'in_development')),
	CONSTRAINT "feature_ideas_decline_reason" CHECK ("feature_ideas"."decline_reason" is null or ("feature_ideas"."status" = 'declined' and char_length("feature_ideas"."decline_reason") between 1 and 200)),
	CONSTRAINT "feature_ideas_merged_target" CHECK ("feature_ideas"."merged_into_id" is null or "feature_ideas"."status" = 'merged'),
	CONSTRAINT "feature_ideas_vote_count" CHECK ("feature_ideas"."vote_count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "feature_ideas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "idea_attempts" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "idea_attempts_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "idea_attempts_kind" CHECK ("idea_attempts"."kind" in ('suggest', 'vote'))
);
--> statement-breakpoint
ALTER TABLE "idea_attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "idea_limits" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "idea_limits_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"kind" text NOT NULL,
	"window_seconds" integer,
	"max_count" integer NOT NULL,
	CONSTRAINT "idea_limits_kind" CHECK ("idea_limits"."kind" in ('suggest', 'vote', 'pending')),
	CONSTRAINT "idea_limits_window" CHECK (("idea_limits"."kind" = 'pending' and "idea_limits"."window_seconds" is null) or ("idea_limits"."kind" <> 'pending' and "idea_limits"."window_seconds" > 0)),
	CONSTRAINT "idea_limits_max_positive" CHECK ("idea_limits"."max_count" > 0)
);
--> statement-breakpoint
ALTER TABLE "idea_limits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "feature_idea_votes" ADD CONSTRAINT "feature_idea_votes_idea_id_feature_ideas_id_fk" FOREIGN KEY ("idea_id") REFERENCES "public"."feature_ideas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feature_idea_votes" ADD CONSTRAINT "feature_idea_votes_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feature_ideas" ADD CONSTRAINT "feature_ideas_author_id_profiles_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feature_ideas" ADD CONSTRAINT "feature_ideas_merged_into_fk" FOREIGN KEY ("merged_into_id") REFERENCES "public"."feature_ideas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "idea_attempts" ADD CONSTRAINT "idea_attempts_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "feature_idea_votes_user_idx" ON "feature_idea_votes" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "feature_ideas_status_votes_idx" ON "feature_ideas" USING btree ("status","vote_count" DESC NULLS LAST,"created_at");--> statement-breakpoint
CREATE INDEX "feature_ideas_author_idx" ON "feature_ideas" USING btree ("author_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "feature_ideas_title_key_idx" ON "feature_ideas" USING btree ("title_key");--> statement-breakpoint
CREATE INDEX "idea_attempts_user_kind_idx" ON "idea_attempts" USING btree ("user_id","kind","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "idea_limits_unique" ON "idea_limits" USING btree ("kind",coalesce("window_seconds", 0));--> statement-breakpoint
CREATE POLICY "feature_idea_votes_select_own" ON "feature_idea_votes" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("feature_idea_votes"."user_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "feature_ideas_select" ON "feature_ideas" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("feature_ideas"."status" in ('open', 'exploring', 'planned', 'in_development', 'shipped') or "feature_ideas"."author_id" = (select app.current_user_id()) or (select app.has_permission('ideas')));
--> statement-breakpoint
-- Ideias e votação em /em-breve (#265, épica #909). Só acrescenta (tabelas,
-- funções, um gatilho e o seed do roadmap); nada que roda hoje muda e nenhuma
-- tela chama as funções ainda (compatível com o código em produção).
-- Tudo abaixo da última policy foi escrito à mão.
--
-- Leitura pública pelas funções `app.ideas_list` e `app.idea_get` (visitante não
-- tem acesso às tabelas, como no resto do app). Escrever só pelas funções
-- `app.idea_*`: o cliente não tem INSERT, UPDATE nem DELETE. Sem linha em
-- `idea_limits`, sugerir e votar recusam (falha fechada, IL002): gravar os
-- valores em cada ambiente por SQL.
create schema if not exists extensions;
--> statement-breakpoint
create extension if not exists pg_trgm with schema extensions;
--> statement-breakpoint
create index "feature_ideas_title_trgm_idx" on public.feature_ideas using gin (title_key extensions.gin_trgm_ops);
--> statement-breakpoint
revoke all on table public.feature_ideas from anon;
--> statement-breakpoint
revoke insert, update, delete on table public.feature_ideas from authenticated;
--> statement-breakpoint
grant select on table public.feature_ideas to authenticated;
--> statement-breakpoint
revoke all on table public.feature_idea_votes from anon;
--> statement-breakpoint
revoke insert, update, delete on table public.feature_idea_votes from authenticated;
--> statement-breakpoint
grant select on table public.feature_idea_votes to authenticated;
--> statement-breakpoint
-- Tabelas internas: só as funções (security definer) leem e gravam.
revoke all on table public.idea_limits from authenticated, anon;
--> statement-breakpoint
revoke all on table public.idea_attempts from authenticated, anon;
--> statement-breakpoint
-- Contagem de votos: mantida por gatilho (evita count(*) em cada listagem).
-- Apagar a ideia (cascata) apaga os votos e o UPDATE não acha linha: sem efeito.
create function app.idea_votes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.feature_ideas set vote_count = vote_count + 1
      where id = new.idea_id;
    return new;
  end if;
  update public.feature_ideas set vote_count = greatest(vote_count - 1, 0)
    where id = old.idea_id;
  return old;
end;
$$;
--> statement-breakpoint
revoke execute on function app.idea_votes_count() from public, anon, authenticated;
--> statement-breakpoint
create trigger feature_idea_votes_count
after insert or delete on public.feature_idea_votes
for each row execute function app.idea_votes_count();
--> statement-breakpoint
-- app.idea_spend: confere e gasta o limite por pessoa (janelas de `idea_limits`,
-- valores fora do repositório). Cada chamada conta. Acima do limite: IL001
-- (a transação é desfeita); sem limite configurado: IL002. A trava por pessoa
-- impede que dois pedidos simultâneos passem juntos. Só outras funções chamam.
create function app.idea_spend(p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  v_limit record;
  v_longest integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(v_user::text || p_kind, 265));
  select max(window_seconds) into v_longest
    from public.idea_limits where kind = p_kind;
  if v_longest is null then
    raise exception 'idea limit is not configured' using errcode = 'IL002';
  end if;
  for v_limit in
    select window_seconds, max_count from public.idea_limits where kind = p_kind
  loop
    if (
      select count(*) from public.idea_attempts a
      where a.user_id = v_user and a.kind = p_kind
        and a.created_at > now() - make_interval(secs => v_limit.window_seconds)
    ) >= v_limit.max_count then
      raise exception 'idea rate limit exceeded' using errcode = 'IL001';
    end if;
  end loop;
  delete from public.idea_attempts a
    where a.user_id = v_user and a.kind = p_kind
      and a.created_at <= now() - make_interval(secs => v_longest);
  insert into public.idea_attempts (user_id, kind) values (v_user, p_kind);
end;
$$;
--> statement-breakpoint
revoke execute on function app.idea_spend(text) from public, anon, authenticated;
--> statement-breakpoint
-- app.ideas_list: lista pública (visitante e logado), só ideias publicadas.
-- `p_sort`: 'top' (mais votadas; desempate: mais antiga primeiro) ou 'recent'.
-- `p_filter`: 'all', 'planned' ou 'shipped'. `p_query`: busca por texto no
-- título e na descrição, sem curingas. As `in_development` vêm primeiro (por
-- progresso, depois votos). Paginação por `p_offset`. `voted`: se quem pergunta
-- votou (falso para visitante). Nunca expõe quem votou nem e-mail; do autor só
-- o nome de usuário. Entrada inválida: 22023.
create function app.ideas_list(
  p_sort text default 'top',
  p_filter text default 'all',
  p_query text default null,
  p_limit integer default 21,
  p_offset integer default 0
)
returns table (
  id uuid,
  title text,
  description text,
  status text,
  origin text,
  progress integer,
  vote_count integer,
  author_handle text,
  created_at timestamptz,
  status_changed_at timestamptz,
  shipped_at timestamptz,
  voted boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := lower(nullif(btrim(coalesce(p_query, '')), ''));
begin
  if p_sort not in ('top', 'recent') or p_filter not in ('all', 'planned', 'shipped')
     or p_limit is null or p_limit not between 1 and 51
     or p_offset is null or p_offset < 0
     or (v_q is not null and char_length(v_q) > 80) then
    raise exception 'invalid idea list request' using errcode = '22023';
  end if;
  return query
  select i.id, i.title, i.description, i.status, i.origin, i.progress,
         i.vote_count, p.handle, i.created_at, i.status_changed_at, i.shipped_at,
         exists (
           select 1 from public.feature_idea_votes v
           where v.idea_id = i.id and v.user_id = app.current_user_id()
         )
  from public.feature_ideas i
  left join public.profiles p on p.id = i.author_id
  where i.status in ('open', 'exploring', 'planned', 'in_development', 'shipped')
    and (p_filter = 'all' or i.status = p_filter)
    and (
      v_q is null
      or strpos(lower(i.title), v_q) > 0
      or strpos(lower(coalesce(i.description, '')), v_q) > 0
    )
  order by
    (i.status = 'in_development') desc,
    case when i.status = 'in_development' then i.progress end desc nulls last,
    case when p_sort = 'top' or i.status = 'in_development' then i.vote_count end desc nulls last,
    case when p_sort = 'recent' then i.created_at end desc nulls last,
    i.created_at asc,
    i.id
  limit p_limit offset p_offset;
end;
$$;
--> statement-breakpoint
revoke execute on function app.ideas_list(text, text, text, integer, integer) from public;
--> statement-breakpoint
grant execute on function app.ideas_list(text, text, text, integer, integer) to anon, authenticated, flomo_app;
--> statement-breakpoint
-- app.idea_get: uma ideia. Pública se publicada; as demais (pendente, recusada,
-- duplicada) só para quem sugeriu, que também vê o motivo da recusa e para onde
-- foi fundida. Sem linha: não existe ou não pode ser vista.
create function app.idea_get(p_id uuid)
returns table (
  id uuid,
  title text,
  description text,
  status text,
  origin text,
  progress integer,
  vote_count integer,
  author_handle text,
  created_at timestamptz,
  status_changed_at timestamptz,
  shipped_at timestamptz,
  voted boolean,
  is_mine boolean,
  decline_reason text,
  merged_into_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.title, i.description, i.status, i.origin, i.progress,
         i.vote_count, p.handle, i.created_at, i.status_changed_at, i.shipped_at,
         exists (
           select 1 from public.feature_idea_votes v
           where v.idea_id = i.id and v.user_id = app.current_user_id()
         ),
         (i.author_id is not null and i.author_id = app.current_user_id()),
         case when i.author_id = app.current_user_id() then i.decline_reason end,
         case when i.author_id = app.current_user_id() then i.merged_into_id end
  from public.feature_ideas i
  left join public.profiles p on p.id = i.author_id
  where i.id = p_id
    and (
      i.status in ('open', 'exploring', 'planned', 'in_development', 'shipped')
      or i.author_id = app.current_user_id()
    )
$$;
--> statement-breakpoint
revoke execute on function app.idea_get(uuid) from public;
--> statement-breakpoint
grant execute on function app.idea_get(uuid) to anon, authenticated, flomo_app;
--> statement-breakpoint
-- app.ideas_mine: "Minhas sugestões" de quem está logado, de qualquer status
-- (pendentes e recusadas com motivo), da mais recente para a mais antiga.
create function app.ideas_mine()
returns table (
  id uuid,
  title text,
  description text,
  status text,
  vote_count integer,
  decline_reason text,
  merged_into_id uuid,
  merged_into_title text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.title, i.description, i.status, i.vote_count, i.decline_reason,
         t.id, t.title, i.created_at
  from public.feature_ideas i
  left join public.feature_ideas t
    on t.id = i.merged_into_id
   and t.status in ('open', 'exploring', 'planned', 'in_development', 'shipped')
  where app.current_user_id() is not null
    and i.author_id = app.current_user_id()
  order by i.created_at desc, i.id
$$;
--> statement-breakpoint
revoke execute on function app.ideas_mine() from public, anon;
--> statement-breakpoint
grant execute on function app.ideas_mine() to authenticated;
--> statement-breakpoint
-- app.ideas_similar: até 3 ideias abertas a voto parecidas com o título que a
-- pessoa digita (pg_trgm), para votar em vez de duplicar.
create function app.ideas_similar(p_title text)
returns table (
  id uuid,
  title text,
  status text,
  vote_count integer,
  voted boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with q as (
    select lower(regexp_replace(btrim(coalesce(p_title, '')), '\s+', ' ', 'g')) as k
  )
  select i.id, i.title, i.status, i.vote_count,
         exists (
           select 1 from public.feature_idea_votes v
           where v.idea_id = i.id and v.user_id = app.current_user_id()
         )
  from public.feature_ideas i, q
  where app.current_user_id() is not null
    and char_length(q.k) >= 3
    and i.status in ('open', 'exploring', 'planned', 'in_development')
    and extensions.similarity(i.title_key, q.k) > 0.3
  order by extensions.similarity(i.title_key, q.k) desc, i.vote_count desc, i.id
  limit 3
$$;
--> statement-breakpoint
revoke execute on function app.ideas_similar(text) from public, anon;
--> statement-breakpoint
grant execute on function app.ideas_similar(text) to authenticated;
--> statement-breakpoint
-- app.idea_suggest: grava uma sugestão em nome de quem está logado, sempre
-- `pending_review` e da comunidade. Título (5 a 80, espaços normalizados) e
-- descrição (até 500) sem links, senão 22023. Devolve ('created', id) ou
-- ('duplicate', id) quando já existe ideia com o mesmo título normalizado que a
-- pessoa pode ver (publicada ou dela): ninguém descobre pendência alheia.
-- Limites: IL001 (por janela), IL002 (sem limite configurado), IL003 (ideias
-- pendentes ao mesmo tempo).
create function app.idea_suggest(p_title text, p_description text default null)
returns table (outcome text, id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  v_title text := regexp_replace(btrim(coalesce(p_title, '')), '\s+', ' ', 'g');
  v_desc text := nullif(btrim(coalesce(p_description, '')), '');
  v_key text;
  v_max_pending integer;
  v_existing uuid;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if char_length(v_title) not between 5 and 80
     or (v_desc is not null and char_length(v_desc) > 500)
     or v_title ~* '(https?://|www\.)'
     or coalesce(v_desc, '') ~* '(https?://|www\.)' then
    raise exception 'invalid idea' using errcode = '22023';
  end if;
  v_key := lower(v_title);

  perform app.idea_spend('suggest');

  select max(max_count) into v_max_pending
    from public.idea_limits where kind = 'pending';
  if v_max_pending is null then
    raise exception 'idea limit is not configured' using errcode = 'IL002';
  end if;
  if (
    select count(*) from public.feature_ideas i
    where i.author_id = v_user and i.status = 'pending_review'
  ) >= v_max_pending then
    raise exception 'too many pending ideas' using errcode = 'IL003';
  end if;

  select i.id into v_existing
  from public.feature_ideas i
  where i.title_key = v_key
    and (
      i.status in ('open', 'exploring', 'planned', 'in_development', 'shipped')
      or (i.author_id = v_user and i.status = 'pending_review')
    )
  order by i.created_at
  limit 1;
  if v_existing is not null then
    return query select 'duplicate'::text, v_existing;
    return;
  end if;

  insert into public.feature_ideas (author_id, title, title_key, description)
  values (v_user, v_title, v_key, v_desc)
  returning feature_ideas.id into v_id;
  return query select 'created'::text, v_id;
end;
$$;
--> statement-breakpoint
revoke execute on function app.idea_suggest(text, text) from public, anon;
--> statement-breakpoint
grant execute on function app.idea_suggest(text, text) to authenticated;
--> statement-breakpoint
-- app.idea_vote / app.idea_unvote: idempotentes (votar duas vezes não duplica,
-- remover duas vezes não falha). Devolvem o resultado, se a pessoa votou e o
-- total. `not_found`: não existe ou não está publicada. `closed` (só ao votar):
-- lançada, recusada ou duplicada não aceita voto novo (tirar o voto vale).
-- Votar na própria ideia é permitido. Limite por minuto: IL001 / IL002.
create function app.idea_vote(p_id uuid)
returns table (outcome text, voted boolean, vote_count integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  v_status text;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  perform app.idea_spend('vote');
  select i.status into v_status from public.feature_ideas i where i.id = p_id;
  if v_status is null
     or v_status not in ('open', 'exploring', 'planned', 'in_development', 'shipped') then
    return query select 'not_found'::text, false, 0;
    return;
  end if;
  if v_status = 'shipped' then
    return query
      select 'closed'::text,
        exists (select 1 from public.feature_idea_votes v where v.idea_id = p_id and v.user_id = v_user),
        (select i.vote_count from public.feature_ideas i where i.id = p_id);
    return;
  end if;
  insert into public.feature_idea_votes (idea_id, user_id) values (p_id, v_user)
    on conflict do nothing;
  return query
    select 'ok'::text, true,
      (select i.vote_count from public.feature_ideas i where i.id = p_id);
end;
$$;
--> statement-breakpoint
revoke execute on function app.idea_vote(uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.idea_vote(uuid) to authenticated;
--> statement-breakpoint
create function app.idea_unvote(p_id uuid)
returns table (outcome text, voted boolean, vote_count integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  v_status text;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  perform app.idea_spend('vote');
  select i.status into v_status from public.feature_ideas i where i.id = p_id;
  if v_status is null
     or v_status not in ('open', 'exploring', 'planned', 'in_development', 'shipped') then
    return query select 'not_found'::text, false, 0;
    return;
  end if;
  delete from public.feature_idea_votes v
    where v.idea_id = p_id and v.user_id = v_user;
  return query
    select 'ok'::text, false,
      (select i.vote_count from public.feature_ideas i where i.id = p_id);
end;
$$;
--> statement-breakpoint
revoke execute on function app.idea_unvote(uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.idea_unvote(uuid) to authenticated;
--> statement-breakpoint
-- app.idea_delete_own: quem sugeriu apaga a própria ideia enquanto está
-- `pending_review`. Falso se não existe, não é dela ou já saiu da pendência.
create function app.idea_delete_own(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  if app.current_user_id() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  delete from public.feature_ideas i
    where i.id = p_id and i.author_id = app.current_user_id()
      and i.status = 'pending_review';
  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;
--> statement-breakpoint
revoke execute on function app.idea_delete_own(uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.idea_delete_own(uuid) to authenticated;
--> statement-breakpoint
-- app.idea_review: quem tem a permissão `ideas` (admin vale como todas; senão
-- 42501) publica (`open`), muda o andamento ou recusa uma ideia. `p_progress`
-- só em `in_development`; `declined` pede motivo curto (até 200); entrada
-- inválida: 22023. Registra `status_changed_at` ao mudar de status e
-- `shipped_at` ao lançar. Falso se não existe ou já foi fundida.
create function app.idea_review(
  p_id uuid,
  p_status text,
  p_progress integer default null,
  p_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_old text;
begin
  if not app.has_permission('ideas') then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if p_status is null
     or p_status not in ('open', 'exploring', 'planned', 'in_development', 'shipped', 'declined')
     or (p_progress is not null and (p_status <> 'in_development' or p_progress not between 0 and 100))
     or (p_status = 'declined' and (v_reason is null or char_length(v_reason) > 200))
     or (p_status <> 'declined' and v_reason is not null) then
    raise exception 'invalid idea review' using errcode = '22023';
  end if;
  select i.status into v_old from public.feature_ideas i
    where i.id = p_id for update;
  if v_old is null or v_old = 'merged' then
    return false;
  end if;
  update public.feature_ideas i set
    status = p_status,
    progress = case when p_status = 'in_development' then p_progress end,
    decline_reason = case when p_status = 'declined' then v_reason end,
    status_changed_at = case when v_old <> p_status then now() else i.status_changed_at end,
    shipped_at = case
      when p_status <> 'shipped' then null
      when v_old <> 'shipped' then now()
      else i.shipped_at
    end,
    updated_at = now()
  where i.id = p_id;
  return true;
end;
$$;
--> statement-breakpoint
revoke execute on function app.idea_review(uuid, text, integer, text) from public, anon;
--> statement-breakpoint
grant execute on function app.idea_review(uuid, text, integer, text) to authenticated;
--> statement-breakpoint
-- app.idea_merge: funde uma duplicata (`p_id`) em outra ideia publicada
-- (`p_into`). Os votos migram para o destino sem duplicar quem votou nas duas;
-- ideias já fundidas na duplicata passam a apontar para o destino. Permissão
-- `ideas` (42501). Falso se alguma não existe, o destino não está publicado, são
-- a mesma ou a duplicata já foi fundida.
create function app.idea_merge(p_id uuid, p_into uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text;
  v_target text;
begin
  if not app.has_permission('ideas') then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if p_id is null or p_into is null or p_id = p_into then
    return false;
  end if;
  perform 1 from public.feature_ideas i
    where i.id in (p_id, p_into) order by i.id for update;
  select i.status into v_old from public.feature_ideas i where i.id = p_id;
  select i.status into v_target from public.feature_ideas i where i.id = p_into;
  if v_old is null or v_old = 'merged'
     or v_target is null
     or v_target not in ('open', 'exploring', 'planned', 'in_development', 'shipped') then
    return false;
  end if;
  insert into public.feature_idea_votes (idea_id, user_id, created_at)
    select p_into, v.user_id, v.created_at
    from public.feature_idea_votes v where v.idea_id = p_id
    on conflict do nothing;
  delete from public.feature_idea_votes where idea_id = p_id;
  update public.feature_ideas set merged_into_id = p_into, updated_at = now()
    where merged_into_id = p_id;
  update public.feature_ideas set
    status = 'merged', merged_into_id = p_into, progress = null,
    decline_reason = null, shipped_at = null,
    status_changed_at = now(), updated_at = now()
  where id = p_id;
  return true;
end;
$$;
--> statement-breakpoint
revoke execute on function app.idea_merge(uuid, uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.idea_merge(uuid, uuid) to authenticated;
--> statement-breakpoint
-- Seed: os itens de `src/content/roadmap.ts` viram ideias da equipe, publicadas,
-- sem autor. Em desenvolvimento, planejado e em estudo (a ordem do arquivo vira
-- a ordem de criação: o desempate da lista é a mais antiga primeiro).
insert into public.feature_ideas (title, title_key, description, status, origin, created_at, status_changed_at)
select t, lower(t), d, s, 'team', c, c
from (values
  ('Importar de outros apps', 'Traga o seu histórico do TV Time, do Letterboxd, do Suite TV e do Bingers para não recomeçar do zero.', 'in_development', now() - interval '16 minutes'),
  ('Reações nos episódios', 'Depois de ver um episódio, diga como se sentiu e vote no personagem favorito.', 'in_development', now() - interval '15 minutes'),
  ('Atividade dos amigos', 'Veja o que as pessoas que você segue estão assistindo, com controle do que você compartilha.', 'in_development', now() - interval '14 minutes'),
  ('Resumo do ano', 'Um retrospecto do que você assistiu e avaliou em cada ano.', 'planned', now() - interval '13 minutes'),
  ('Personalizar o Descobrir', 'Escolha quais listas aparecem no Descobrir e em que ordem.', 'planned', now() - interval '12 minutes'),
  ('Listas avançadas', 'Listas temáticas, colaborativas e compartilháveis, além das listas simples.', 'planned', now() - interval '11 minutes'),
  ('Explorar', 'Descubra o que assistir a seguir com base no que está em alta e no que está nos seus serviços de streaming.', 'planned', now() - interval '10 minutes'),
  ('Estatísticas avançadas', 'Tempo assistido, ritmo, gêneros favoritos e como o seu gosto evolui ao longo do tempo.', 'planned', now() - interval '9 minutes'),
  ('Recomendações', 'Sugestões a partir do que você assistiu e do que seus amigos estão vendo.', 'planned', now() - interval '8 minutes'),
  ('Compartilhar o que você assistiu', 'Depois de marcar um episódio ou filme como assistido, compartilhe com os amigos nas redes sociais, só se você quiser.', 'exploring', now() - interval '7 minutes'),
  ('Conquistas', 'Marcos e conquistas pelo que você assiste, avalia e compartilha.', 'exploring', now() - interval '6 minutes'),
  ('Notícias', 'Novidades sobre os títulos que você acompanha.', 'exploring', now() - interval '5 minutes'),
  ('Comunidades', 'Espaços para conversar sobre uma série, um gênero ou um fandom.', 'exploring', now() - interval '4 minutes'),
  ('Escolha em grupo', 'Ajuda para decidir o que assistir quando tem mais gente no sofá.', 'exploring', now() - interval '3 minutes'),
  ('Jogos', 'Desafios e jogos entre amigos usando o catálogo de títulos.', 'exploring', now() - interval '2 minutes'),
  ('Aplicativos para celular', 'Flomo no iOS e no Android, com a mesma conta da versão web.', 'exploring', now() - interval '1 minutes')
) as v (t, d, s, c);
