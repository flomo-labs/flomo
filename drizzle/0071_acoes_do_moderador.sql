-- Ações do moderador sobre denúncias (#797, parte da moderação #89). Acrescenta
-- `moderation_actions` e `comments.spoiler_by_moderation` (default false),
-- troca o corpo de três funções existentes (mesma assinatura) e cria duas
-- funções novas. Compatível com o código em produção: nada que roda hoje
-- depende do que muda, e nenhuma tela chama as funções novas ainda.
--
-- O que muda em algo existente:
--  - app.guard_comment_moderation: além de `moderation_status`, o autor também
--    não muda `spoiler_by_moderation` nem tira o spoiler que a moderação pôs.
--  - gatilho comments_set_updated_at: marcar spoiler pela moderação não conta
--    como edição do autor.
--  - app.admin_profile_summaries (0045): passa a aceitar quem tem a permissão
--    `reports` (admin vale como todas), para a fila mostrar quem foi denunciado.
-- Tudo abaixo da última policy foi escrito à mão.
CREATE TABLE "moderation_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid NOT NULL,
	"actor_id" uuid NOT NULL,
	"actor_role" text NOT NULL,
	"permission" text NOT NULL,
	"action" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" uuid NOT NULL,
	"target_user_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "moderation_actions_action" CHECK ("moderation_actions"."action" in ('hide', 'remove', 'mark_spoiler', 'dismiss')),
	CONSTRAINT "moderation_actions_actor_role" CHECK ("moderation_actions"."actor_role" in ('admin', 'moderator')),
	CONSTRAINT "moderation_actions_reason" CHECK (char_length("moderation_actions"."reason") between 1 and 500 and "moderation_actions"."reason" ~ '[^[:space:]]')
);
--> statement-breakpoint
ALTER TABLE "moderation_actions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "comments" ADD COLUMN "spoiler_by_moderation" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "moderation_actions_report_idx" ON "moderation_actions" USING btree ("report_id");--> statement-breakpoint
CREATE INDEX "moderation_actions_target_user_idx" ON "moderation_actions" USING btree ("target_user_id","created_at");--> statement-breakpoint
CREATE POLICY "moderation_actions_select_moderator" ON "moderation_actions" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select app.has_permission('reports')));
--> statement-breakpoint
-- Privilégios (#98): o cliente só lê; a escrita é só pela função abaixo.
revoke all on table public.moderation_actions from anon;
--> statement-breakpoint
revoke insert, update, delete on table public.moderation_actions from authenticated;
--> statement-breakpoint
grant select on table public.moderation_actions to authenticated;
--> statement-breakpoint
-- A situação de moderação e o spoiler da moderação só mudam pelo servidor
-- (`postgres`, inclusive as funções security definer). O autor segue editando o
-- próprio spoiler, menos tirar o que a moderação pôs.
create or replace function app.guard_comment_moderation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'postgres' then
    if tg_op = 'INSERT' then
      new.moderation_status := 'published';
      new.spoiler_by_moderation := false;
    else
      if new.moderation_status is distinct from old.moderation_status then
        raise exception 'a situação de moderação do comentário não pode ser alterada pelo autor'
          using errcode = 'insufficient_privilege';
      end if;
      if new.spoiler_by_moderation is distinct from old.spoiler_by_moderation
         or (old.spoiler_by_moderation and not new.contains_spoilers) then
        raise exception 'o aviso de spoiler da moderação não pode ser alterado pelo autor'
          using errcode = 'insufficient_privilege';
      end if;
    end if;
  end if;
  return new;
end;
$$;
--> statement-breakpoint
drop trigger comments_set_updated_at on public.comments;
--> statement-breakpoint
create trigger comments_set_updated_at
before update of body, contains_spoilers on public.comments
for each row
when (
  old.body is distinct from new.body
  or (
    old.contains_spoilers is distinct from new.contains_spoilers
    and old.spoiler_by_moderation is not distinct from new.spoiler_by_moderation
  )
)
execute function app.set_updated_at();
--> statement-breakpoint
-- Resumo de perfil para a fila de moderação: quem tem a permissão `reports`
-- (admin vale como todas). Mesmo conteúdo da 0045: nunca bio, e-mail ou outros
-- campos.
create or replace function app.admin_profile_summaries(p_ids uuid[])
returns table (id uuid, handle text, display_name text, avatar_url text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.has_permission('reports') then
    raise exception 'permission required' using errcode = '42501';
  end if;
  if p_ids is null or cardinality(p_ids) > 200 then
    raise exception 'invalid ids' using errcode = '22023';
  end if;
  return query
    select p.id, p.handle, p.display_name, p.avatar_url
    from public.profiles p
    where p.id = any (p_ids);
end;
$$;
--> statement-breakpoint
-- app.moderation_act: o moderador age sobre uma denúncia aberta, em nome de
-- quem está logado. Ações: hide e remove (comentário), mark_spoiler (comentário)
-- e dismiss (qualquer alvo; perfil só aceita dismiss até a #801).
--
-- Quem: `app.has_permission('reports')` (admin vale como todas); senão 42501.
-- Entrada inválida (ação desconhecida, motivo vazio ou com mais de 500
-- caracteres): 22023. Ninguém modera a si mesmo (alvo da denúncia é a própria
-- pessoa: 'self') e quem não é admin não age sobre admin ('protected').
-- Agir resolve (ou, em dismiss, dispensa) TODAS as denúncias abertas do mesmo
-- alvo, num registro só em `moderation_actions` com quem agiu, o cargo, a
-- permissão usada, o motivo e a pessoa moderada. A trava da linha da denúncia
-- impede dois moderadores de agirem juntos ('already_handled').
-- Remover é definitivo: um comentário removido não volta a oculto e não recebe
-- spoiler ('conflict'). Ocultar um comentário já oculto repete sem erro.
-- Devolve: ok | not_found | already_handled | self | protected | not_applicable
-- | target_gone | conflict.
create function app.moderation_act(
  p_report_id uuid,
  p_action text,
  p_reason text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := app.current_user_id();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_report public.reports%rowtype;
  v_actor_role text;
  v_target_role text;
  v_status text;
begin
  if v_actor is null or not app.has_permission('reports') then
    raise exception 'permission required' using errcode = '42501';
  end if;
  if p_report_id is null
     or p_action is null
     or p_action not in ('hide', 'remove', 'mark_spoiler', 'dismiss')
     or char_length(v_reason) not between 1 and 500 then
    raise exception 'invalid moderation action' using errcode = '22023';
  end if;

  select * into v_report from public.reports r where r.id = p_report_id for update;
  if not found then
    return 'not_found';
  end if;
  if v_report.status <> 'open' then
    return 'already_handled';
  end if;
  if v_report.target_user_id = v_actor then
    return 'self';
  end if;
  select r.role into v_actor_role from public.user_roles r where r.user_id = v_actor;
  select r.role into v_target_role from public.user_roles r
    where r.user_id = v_report.target_user_id;
  if v_target_role = 'admin' and v_actor_role is distinct from 'admin' then
    return 'protected';
  end if;

  if p_action <> 'dismiss' then
    if v_report.target_type <> 'comment' then
      return 'not_applicable';
    end if;
    select c.moderation_status into v_status
    from public.comments c where c.id = v_report.target_id for update;
    if not found then
      return 'target_gone';
    end if;
    if p_action = 'remove' then
      update public.comments set moderation_status = 'removed'
      where id = v_report.target_id;
    elsif v_status = 'removed' then
      return 'conflict';
    elsif p_action = 'hide' then
      update public.comments set moderation_status = 'hidden'
      where id = v_report.target_id;
    else
      update public.comments
      set contains_spoilers = true, spoiler_by_moderation = true
      where id = v_report.target_id;
    end if;
  end if;

  update public.reports r
  set status = case when p_action = 'dismiss' then 'dismissed' else 'resolved' end
  where r.target_type = v_report.target_type
    and r.target_id = v_report.target_id
    and r.status = 'open';

  insert into public.moderation_actions (
    report_id, actor_id, actor_role, permission, action,
    target_type, target_id, target_user_id, reason
  ) values (
    v_report.id, v_actor, v_actor_role, 'reports', p_action,
    v_report.target_type, v_report.target_id, v_report.target_user_id, v_reason
  );
  return 'ok';
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_act(uuid, text, text) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_act(uuid, text, text) to authenticated;
--> statement-breakpoint
-- app.moderation_reported_comments: o moderador vê o comentário de cada
-- denúncia (inclusive já oculto ou removido), sem ganhar leitura geral dos
-- comentários. Só para quem tem a permissão `reports`; no máximo 100 denúncias
-- por chamada; denúncia de perfil ou de comentário apagado não devolve linha.
create function app.moderation_reported_comments(p_report_ids uuid[])
returns table (
  report_id uuid,
  comment_id uuid,
  user_id uuid,
  title_id uuid,
  body text,
  contains_spoilers boolean,
  moderation_status text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.has_permission('reports') then
    raise exception 'permission required' using errcode = '42501';
  end if;
  if p_report_ids is null or cardinality(p_report_ids) > 100 then
    raise exception 'invalid ids' using errcode = '22023';
  end if;
  return query
    select r.id, c.id, c.user_id, c.title_id, c.body, c.contains_spoilers,
           c.moderation_status, c.created_at
    from public.reports r
    join public.comments c on c.id = r.target_id
    where r.id = any (p_report_ids) and r.target_type = 'comment';
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_reported_comments(uuid[]) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_reported_comments(uuid[]) to authenticated;
