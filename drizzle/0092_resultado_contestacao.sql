ALTER TABLE "notifications" DROP CONSTRAINT "notifications_no_actor_for_moderation";--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_no_actor_for_moderation" CHECK ("notifications"."type" not in ('moderation_notice', 'moderation_sanction', 'report_outcome', 'contest_outcome') or "notifications"."actor_id" is null);
--> statement-breakpoint
-- Resultado da contestação (#835). Daqui para baixo, escrito à mão. Quando a
-- contestação deixa de estar em análise, quem contestou recebe a notificação,
-- sem quem decidiu. A decisão vai em `target_type` (`contest_<status>`) e o
-- alvo é a ação contestada. Compatível com o código em produção, que não mostra
-- um tipo de notificação que não conhece.
create function app.notify_contest_outcome()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.notification_create(
    new.user_id, 'contest_outcome', null, 'contest_' || new.status,
    new.action_id, null);
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function app.notify_contest_outcome() from public, anon, authenticated;
--> statement-breakpoint
create trigger moderation_contests_notify_outcome
after update of status on public.moderation_contests
for each row when (old.status = 'open' and new.status in ('upheld', 'reversed'))
execute function app.notify_contest_outcome();
