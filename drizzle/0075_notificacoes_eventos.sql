-- Eventos que geram notificação (#824, épica #87). Só acrescenta funções de
-- gatilho e gatilhos novos; não muda tabela nem função existente. Compatível com
-- o código em produção: nada novo é chamado por ele, os gatilhos apenas criam
-- linhas em `notifications` depois da ação original.
-- Todas as funções são gatilhos security definer (sem EXECUTE ao cliente) e
-- chamam `app.notification_create`, que já recusa a própria ação e o bloqueio.

-- Seguir (pedido, novo seguidor) e aceitar. O estado de nascimento vem do gatilho
-- BEFORE, então aqui `new.status` já é o definitivo.
create function app.notify_follow_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if app.restriction_of(new.follower_id) is not null then
    return new;
  end if;
  if new.status = 'requested' then
    perform app.notification_create(
      new.followee_id, 'follow_request', new.follower_id,
      'profile', new.follower_id, 'follow_request:' || new.follower_id);
  else
    perform app.notification_create(
      new.followee_id, 'new_follower', new.follower_id,
      'profile', new.follower_id, 'new_follower:' || new.follower_id);
  end if;
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function app.notify_follow_created() from public;
--> statement-breakpoint
create trigger follows_notify_created
after insert on public.follows
for each row execute function app.notify_follow_created();
--> statement-breakpoint
-- Aceite (inclusive o automático, quando o perfil privado vira público): avisa
-- quem pediu e marca como lido o pedido de quem aceitou.
create function app.notify_follow_accepted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'requested' and new.status = 'accepted' then
    update public.notifications n set read_at = now()
      where n.user_id = new.followee_id
        and n.group_key = 'follow_request:' || new.follower_id
        and n.read_at is null;
    if app.restriction_of(new.followee_id) is null then
      perform app.notification_create(
        new.follower_id, 'follow_accepted', new.followee_id,
        'profile', new.followee_id, 'follow_accepted:' || new.followee_id);
    end if;
  end if;
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function app.notify_follow_accepted() from public;
--> statement-breakpoint
create trigger follows_notify_accepted
after update of status on public.follows
for each row execute function app.notify_follow_accepted();
--> statement-breakpoint
-- Pedido cancelado ou recusado, ou deixar de seguir: o aviso ainda não lido do
-- dono perde o sentido e sai. Não lidos de quem já viu ficam como histórico.
create function app.notify_follow_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications n
    where n.user_id = old.followee_id
      and n.read_at is null
      and n.group_key = case old.status
        when 'requested' then 'follow_request:' || old.follower_id
        else 'new_follower:' || old.follower_id
      end;
  return old;
end;
$$;
--> statement-breakpoint
revoke execute on function app.notify_follow_deleted() from public;
--> statement-breakpoint
create trigger follows_notify_deleted
after delete on public.follows
for each row execute function app.notify_follow_deleted();
--> statement-breakpoint
-- Curtida em comentário. Agrupa por comentário ("N pessoas curtiram"). Só
-- notifica se o comentário está publicado e se quem curtiu compartilha curtidas
-- (mesmo interruptor `share_likes` da atividade, padrão por idade): a regra de
-- curtidas anônimas (#396) não pode vazar por aqui para quem não compartilha.
create function app.notify_comment_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid;
begin
  select c.user_id into v_author
    from public.comments c
    where c.id = new.comment_id and c.moderation_status = 'published';
  if v_author is null or app.restriction_of(new.user_id) is not null then
    return new;
  end if;
  if not coalesce((select s.share_likes from app.activity_sharing_of(new.user_id) s), false) then
    return new;
  end if;
  perform app.notification_create(
    v_author, 'comment_like', new.user_id,
    'comment', new.comment_id, 'comment_like:' || new.comment_id);
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function app.notify_comment_like() from public;
--> statement-breakpoint
create trigger comment_likes_notify_created
after insert on public.comment_likes
for each row execute function app.notify_comment_like();
--> statement-breakpoint
-- Descurtir tira a pessoa do grupo ainda não lido; sem ninguém, a linha sai.
create function app.notify_comment_unlike()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.notifications n
    set actor_ids = array_remove(n.actor_ids, old.user_id),
        actor_id = (array_remove(n.actor_ids, old.user_id))[
          cardinality(array_remove(n.actor_ids, old.user_id))]
    where n.group_key = 'comment_like:' || old.comment_id
      and n.read_at is null
      and old.user_id = any (n.actor_ids);
  delete from public.notifications n
    where n.group_key = 'comment_like:' || old.comment_id
      and n.read_at is null
      and cardinality(n.actor_ids) = 0;
  return old;
end;
$$;
--> statement-breakpoint
revoke execute on function app.notify_comment_unlike() from public;
--> statement-breakpoint
create trigger comment_likes_notify_deleted
after delete on public.comment_likes
for each row execute function app.notify_comment_unlike();
--> statement-breakpoint
-- Moderação: aviso (ocultar, remover, marcar spoiler) e sanção (advertir,
-- suspender, banir) para quem foi moderado. Sem quem agiu: o banco recusa
-- `actor_id` nesses tipos. A notificação só aponta para a tela
-- /avisos-da-moderacao, que segue com o texto e a contestação. Dispensar não
-- avisa ninguém.
create function app.notify_moderation_action()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.action in ('hide', 'remove', 'mark_spoiler') then
    perform app.notification_create(
      new.target_user_id, 'moderation_notice', null, 'moderation_action', new.id, null);
  elsif new.action in ('warn', 'suspend', 'ban') then
    perform app.notification_create(
      new.target_user_id, 'moderation_sanction', null, 'moderation_action', new.id, null);
  end if;
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function app.notify_moderation_action() from public;
--> statement-breakpoint
create trigger moderation_actions_notify
after insert on public.moderation_actions
for each row execute function app.notify_moderation_action();
--> statement-breakpoint
-- Retorno a quem denunciou (#819, parte de back): quando a denúncia deixa de
-- estar aberta, quem denunciou recebe "analisada". Só o id da denúncia (que a
-- pessoa já lê pelo RLS); nunca quem moderou, a ação nem quem foi denunciado.
create function app.notify_report_outcome()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'open' and new.status in ('resolved', 'dismissed') then
    perform app.notification_create(
      new.reporter_id, 'report_outcome', null, 'report', new.id, null);
  end if;
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function app.notify_report_outcome() from public;
--> statement-breakpoint
create trigger reports_notify_outcome
after update of status on public.reports
for each row execute function app.notify_report_outcome();
