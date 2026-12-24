-- Os avisos de novidades e o e-mail de pedido de seguir passam a ser
-- independentes (#829): cada interruptor e cada link de descadastro desliga só
-- o seu. Substitui o vínculo criado em 0094 e tratado em 0095. Só funções.

-- Igual à da 0094, sem olhar a escolha dos avisos no pedido de seguir.
create or replace function app.notification_email_eligible(p_only_user uuid)
returns table (
  user_id uuid,
  email text,
  type text,
  source_id uuid,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.email::text, n.type, n.id, n.created_at
  from public.notifications n
  join auth.users u on u.id = n.user_id
  where n.type in ('moderation_notice', 'moderation_sanction', 'contest_outcome')
    and n.created_at > now() - interval '7 days'
    and u.email is not null
    and u.email_confirmed_at is not null
    and u.deleted_at is null
    and coalesce(u.is_anonymous, false) = false
    and (p_only_user is null or u.id = p_only_user)
    and not exists (
      select 1 from public.notification_email_sends s
      where s.user_id = u.id and s.type = n.type and s.source_id = n.id
    )
  union all
  (
    select distinct on (f.followee_id)
      u.id, u.email::text, 'follow_request'::text, f.follower_id, f.created_at
    from public.follows f
    join auth.users u on u.id = f.followee_id
    join public.account_privacy a on a.user_id = u.id
    where f.status = 'requested'
      and f.created_at > now() - interval '24 hours'
      and u.email is not null
      and u.email_confirmed_at is not null
      and u.deleted_at is null
      and coalesce(u.is_anonymous, false) = false
      and (u.banned_until is null or u.banned_until <= now())
      and a.birth_date <= (current_date - interval '18 years')::date
      and (p_only_user is null or u.id = p_only_user)
      and app.restriction_of(f.followee_id) is distinct from 'banned'
      and app.restriction_of(f.follower_id) is null
      and not app.blocked_between(f.followee_id, f.follower_id)
      and not exists (
        select 1 from public.notification_preferences p
        where p.user_id = u.id and p.type = 'follow_request'
          and p.channel = 'email' and not p.enabled
      )
      and not exists (
        select 1 from public.notification_email_sends s
        where s.user_id = u.id and s.type = 'follow_request'
          and (s.source_id = f.follower_id
            or s.sent_at > now() - interval '24 hours')
      )
    order by f.followee_id, f.created_at
  )
$$;
--> statement-breakpoint
-- Igual à da 0095, sem mexer na preferência do pedido de seguir.
create or replace function app.email_announcements_preference_set(
  p_enabled boolean
)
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
  insert into public.email_preferences (user_id, announcements, updated_at)
  values (v_user, p_enabled, now())
  on conflict (user_id) do update
    set announcements = excluded.announcements, updated_at = now();
end;
$$;
