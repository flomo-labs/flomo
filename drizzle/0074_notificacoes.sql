-- Notificações (#823, primeira história da épica #87). Acrescenta a tabela
-- `notifications` e as funções de criar, listar, contar e marcar como lida; não
-- muda nada existente. Compatível com o código em produção.
-- Tudo abaixo da última policy foi escrito à mão.
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"type" text NOT NULL,
	"actor_id" uuid,
	"actor_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"target_type" text,
	"target_id" uuid,
	"group_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	CONSTRAINT "notifications_type_format" CHECK ("notifications"."type" ~ '^[a-z][a-z_]{0,39}$'),
	CONSTRAINT "notifications_target_type_format" CHECK ("notifications"."target_type" is null or "notifications"."target_type" ~ '^[a-z][a-z_]{0,39}$'),
	CONSTRAINT "notifications_group_key_length" CHECK ("notifications"."group_key" is null or char_length("notifications"."group_key") between 1 and 120),
	CONSTRAINT "notifications_actor_ids_max" CHECK (cardinality("notifications"."actor_ids") <= 100),
	CONSTRAINT "notifications_no_actor_for_moderation" CHECK ("notifications"."type" not in ('moderation_notice', 'moderation_sanction', 'report_outcome') or "notifications"."actor_id" is null)
);
--> statement-breakpoint
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_actor_id_profiles_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notifications_user_created_idx" ON "notifications" USING btree ("user_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "notifications_unread_idx" ON "notifications" USING btree ("user_id","created_at" DESC NULLS LAST) WHERE "notifications"."read_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_unread_group_unique" ON "notifications" USING btree ("user_id","group_key") WHERE "notifications"."read_at" is null and "notifications"."group_key" is not null;--> statement-breakpoint
CREATE POLICY "notifications_select_own" ON "notifications" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("notifications"."user_id" = (select app.current_user_id()));
--> statement-breakpoint
-- Privilégios (#98): o cliente só lê as próprias linhas; escreve só pelas
-- funções. Nada para anon (visitante não tem notificações).
revoke all on table public.notifications from anon;
--> statement-breakpoint
revoke insert, update, delete on table public.notifications from authenticated;
--> statement-breakpoint
grant select on table public.notifications to authenticated;
--> statement-breakpoint
-- app.notification_create: ÚNICO caminho de criação, chamado por outras funções
-- security definer que geram os eventos (#824); sem EXECUTE para o cliente.
-- Não cria (devolve null) quando a pessoa age sobre si mesma ou há bloqueio
-- entre as duas, em qualquer sentido. Com `p_group_key`, reúne numa só linha
-- não lida (conta mais uma pessoa, guarda a mais recente e sobe a linha para o
-- topo). Guarda de retenção: apaga, só desta pessoa, o que passou de 90 dias.
-- Tipos de moderação com `p_actor` são recusados pelo banco (constraint).
create function app.notification_create(
  p_user uuid,
  p_type text,
  p_actor uuid default null,
  p_target_type text default null,
  p_target_id uuid default null,
  p_group_key text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_user is null or p_user is not distinct from p_actor then
    return null;
  end if;
  if p_actor is not null and app.blocked_between(p_user, p_actor) then
    return null;
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    return null;
  end if;
  delete from public.notifications n
    where n.user_id = p_user and n.created_at < now() - interval '90 days';
  -- No grupo, quem repete a ação (curtir, descurtir e curtir de novo) não conta
  -- de novo nem sobe a linha: nesse caso a função devolve null.
  insert into public.notifications as n
    (user_id, type, actor_id, actor_ids, target_type, target_id, group_key)
  values (
    p_user, p_type, p_actor,
    case when p_actor is null then '{}'::uuid[] else array[p_actor] end,
    p_target_type, p_target_id, p_group_key
  )
  on conflict (user_id, group_key)
    where read_at is null and group_key is not null
  do update set
    actor_ids = case
      when cardinality(n.actor_ids) >= 100 then n.actor_ids
      else n.actor_ids || excluded.actor_id
    end,
    actor_id = excluded.actor_id,
    created_at = now()
  where excluded.actor_id is not null
    and not (excluded.actor_id = any (n.actor_ids))
  returning n.id into v_id;
  return v_id;
end;
$$;
--> statement-breakpoint
revoke execute on function app.notification_create(uuid, text, uuid, text, uuid, text) from public, anon, authenticated;
--> statement-breakpoint
-- app.notifications_visible: o que a pessoa logada pode ver (de 90 dias para
-- cá; sem as linhas em que todas as pessoas que agiram estão bloqueadas, em
-- qualquer sentido). Apoio da lista, da contagem e de marcar como lida; sem
-- EXECUTE para o cliente.
create function app.notifications_visible()
returns setof public.notifications
language sql
stable
security definer
set search_path = ''
as $$
  select n.*
  from public.notifications n
  where n.user_id = app.current_user_id()
    and n.created_at >= now() - interval '90 days'
    and (
      n.actor_id is null
      or exists (
        select 1 from unnest(n.actor_ids) a
        where not app.blocked_between(n.user_id, a)
      )
    )
$$;
--> statement-breakpoint
revoke execute on function app.notifications_visible() from public, anon, authenticated;
--> statement-breakpoint
--> statement-breakpoint
-- app.notifications_list: página de notificações, da mais recente para a mais
-- antiga, com cursor (`p_before_created_at` e `p_before_id` da última linha da
-- página anterior; um sem o outro é erro 22023). Devolve só nome, handle e foto
-- de quem agiu (a pessoa mais recente do grupo que não esteja bloqueada) e
-- quantas pessoas do grupo não estão bloqueadas. Ordena e compara o cursor em
-- milissegundos: o cursor passa por Date do JavaScript, que perde os
-- microssegundos do banco.
create function app.notifications_list(
  p_limit integer default 30,
  p_before_created_at timestamptz default null,
  p_before_id uuid default null
)
returns table (
  id uuid,
  type text,
  actor_id uuid,
  actor_handle text,
  actor_display_name text,
  actor_avatar_url text,
  actor_count integer,
  target_type text,
  target_id uuid,
  created_at timestamptz,
  read_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if app.current_user_id() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if (p_before_created_at is null) is distinct from (p_before_id is null) then
    raise exception 'cursor incomplete' using errcode = '22023';
  end if;
  return query
    select n.id, n.type, p.id, p.handle, p.display_name, p.avatar_url,
           coalesce(g.cnt, 1)::integer,
           n.target_type, n.target_id, n.created_at, n.read_at
    from app.notifications_visible() n
    left join lateral (
      select count(*) as cnt,
             (array_agg(a.actor order by a.pos desc))[1] as latest
      from unnest(n.actor_ids) with ordinality a(actor, pos)
      where not app.blocked_between(n.user_id, a.actor)
    ) g on n.actor_id is not null
    left join public.profiles p on p.id = g.latest
    where p_before_created_at is null
       or (date_trunc('milliseconds', n.created_at), n.id)
            < (date_trunc('milliseconds', p_before_created_at), p_before_id)
    order by date_trunc('milliseconds', n.created_at) desc, n.id desc
    limit greatest(1, least(coalesce(p_limit, 30), 50));
end;
$$;
--> statement-breakpoint
revoke execute on function app.notifications_list(integer, timestamptz, uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.notifications_list(integer, timestamptz, uuid) to authenticated;
--> statement-breakpoint
-- app.notifications_unread_count: não lidas, com teto de 100 (a tela mostra
-- "99+"), para a contagem ser barata mesmo com muitas.
create function app.notifications_unread_count()
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if app.current_user_id() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  return (
    select count(*)::integer from (
      select 1 from app.notifications_visible() n
      where n.read_at is null
      limit 100
    ) c
  );
end;
$$;
--> statement-breakpoint
revoke execute on function app.notifications_unread_count() from public, anon;
--> statement-breakpoint
grant execute on function app.notifications_unread_count() to authenticated;
--> statement-breakpoint
-- app.notification_mark_read: marca uma como lida. Devolve false se não existe,
-- é de outra pessoa, não está visível ou já estava lida (sem distinguir, para não revelar nada).
create function app.notification_mark_read(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  v_done integer;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  update public.notifications n set read_at = now()
    where n.id = p_id and n.user_id = v_user and n.read_at is null
      and n.id in (select v.id from app.notifications_visible() v);
  get diagnostics v_done = row_count;
  return v_done > 0;
end;
$$;
--> statement-breakpoint
revoke execute on function app.notification_mark_read(uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.notification_mark_read(uuid) to authenticated;
--> statement-breakpoint
-- app.notifications_mark_all_read: marca as não lidas visíveis da pessoa;
-- devolve quantas.
create function app.notifications_mark_all_read()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  v_done integer;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  update public.notifications n set read_at = now()
    where n.user_id = v_user and n.read_at is null
      and n.id in (select v.id from app.notifications_visible() v);
  get diagnostics v_done = row_count;
  return v_done;
end;
$$;
--> statement-breakpoint
revoke execute on function app.notifications_mark_all_read() from public, anon;
--> statement-breakpoint
grant execute on function app.notifications_mark_all_read() to authenticated;
