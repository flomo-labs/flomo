-- Preferência dos avisos de novidades por e-mail na tela de Configurações
-- (#829, épica #910). Só funções: a tabela `email_preferences` (0085) continua
-- sem grant para o cliente, e a pessoa só alcança a própria linha.

-- Verdadeiro se a pessoa logada recebe os avisos (sem linha = recebe).
create function app.email_announcements_preference_get()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  return coalesce(
    (select e.announcements from public.email_preferences e
     where e.user_id = v_user),
    true
  );
end;
$$;
--> statement-breakpoint
-- Liga ou desliga os avisos. Sem linha própria, o e-mail de pedido de seguir
-- acompanha esta escolha (0094). Desligar o leva junto, como no descadastro por
-- link. Religar os avisos não o religa: grava desligado antes. Nunca grava
-- ligado, porque a linha ligada valeria contra um descadastro posterior.
create function app.email_announcements_preference_set(p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_enabled is null then
    raise exception 'invalid preference' using errcode = '22023';
  end if;
  if p_enabled and not app.email_announcements_preference_get() then
    insert into public.notification_preferences (user_id, type, channel, enabled)
    values (v_user, 'follow_request', 'email', false)
    on conflict (user_id, type, channel) do nothing;
  end if;
  insert into public.email_preferences (user_id, announcements, updated_at)
  values (v_user, p_enabled, now())
  on conflict (user_id) do update
    set announcements = excluded.announcements, updated_at = now();
end;
$$;
--> statement-breakpoint
revoke all on function app.email_announcements_preference_get()
  from public, anon;
--> statement-breakpoint
revoke all on function app.email_announcements_preference_set(boolean)
  from public, anon;
--> statement-breakpoint
grant execute on function app.email_announcements_preference_get()
  to authenticated;
--> statement-breakpoint
grant execute on function app.email_announcements_preference_set(boolean)
  to authenticated;
