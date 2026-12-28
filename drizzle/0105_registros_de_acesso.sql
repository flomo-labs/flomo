CREATE TABLE "access_logs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"ip" "inet" NOT NULL,
	"hour_start" timestamp with time zone NOT NULL,
	"accessed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "access_logs_user_ip_hour_unique" UNIQUE("user_id","ip","hour_start")
);
--> statement-breakpoint
ALTER TABLE "access_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "access_logs_accessed_idx" ON "access_logs" USING btree ("accessed_at");--> statement-breakpoint
-- Escrito à mão (#90). Só acrescenta a tabela e funções; compatível com o
-- código em produção. A tabela é alcançada apenas pelas funções abaixo.
revoke all on table public.access_logs from authenticated, anon;
--> statement-breakpoint
revoke all on sequence public.access_logs_id_seq from authenticated, anon;
--> statement-breakpoint
-- app.record_access: grava o acesso de quem está logado, uma vez por IP e hora.
create function app.record_access(p_ip inet)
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
  insert into public.access_logs (user_id, ip, hour_start)
  values (v_user, p_ip, date_trunc('hour', now(), 'UTC'))
  on conflict (user_id, ip, hour_start) do nothing;
end;
$$;
--> statement-breakpoint
revoke all on function app.record_access(inet) from public, anon;
--> statement-breakpoint
grant execute on function app.record_access(inet) to authenticated;
--> statement-breakpoint
-- app.purge_access_logs: apaga os registros com mais de 6 meses. Chamada pela
-- rotina diária, que não tem usuário.
create function app.purge_access_logs()
returns integer
language sql
security definer
set search_path = ''
as $$
  with deleted as (
    delete from public.access_logs
    where accessed_at < now() - interval '6 months'
    returning 1
  )
  select count(*)::integer from deleted
$$;
--> statement-breakpoint
revoke all on function app.purge_access_logs() from public, anon, authenticated;
--> statement-breakpoint
grant execute on function app.purge_access_logs() to flomo_app;
--> statement-breakpoint
-- app.export_my_restricted_data: para a exportação dos dados, devolve a quem
-- está logado o que é dessa pessoa e o RLS não deixa ler. Nunca quem moderou.
-- Denúncia dispensada não é medida e fica de fora.
create function app.export_my_restricted_data()
returns jsonb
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
  return jsonb_build_object(
    'registrosDeAcesso', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'ip', host(l.ip), 'accessedAt', l.accessed_at
      ) order by l.accessed_at, l.id), '[]'::jsonb)
      from public.access_logs l where l.user_id = v_user
    ),
    'medidasDaModeracao', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'action', a.action, 'targetType', a.target_type,
        'targetId', a.target_id, 'reason', a.reason, 'createdAt', a.created_at
      ) order by a.created_at, a.id), '[]'::jsonb)
      from public.moderation_actions a
      where a.target_user_id = v_user and a.action <> 'dismiss'
    ),
    'sancoes', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'actionId', s.action_id, 'kind', s.kind, 'days', s.days,
        'startsAt', s.starts_at, 'endsAt', s.ends_at,
        'liftedAt', s.lifted_at, 'liftReason', s.lift_reason
      ) order by s.starts_at, s.id), '[]'::jsonb)
      from public.account_sanctions s where s.user_id = v_user
    ),
    'conteudoRetiradoDoPerfil', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'field', r.field, 'previousValue', r.previous_value,
        'createdAt', r.created_at
      ) order by r.created_at, r.action_id), '[]'::jsonb)
      from public.profile_content_removals r where r.user_id = v_user
    ),
    'timesDoRewatch', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'year', t.year, 'team', t.team, 'updatedAt', t.updated_at
      ) order by t.year), '[]'::jsonb)
      from public.rewatch_teams t where t.user_id = v_user
    ),
    'codigosDeAcessoAntecipado', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'createdAt', e.created_at
      ) order by e.created_at, e.id), '[]'::jsonb)
      from public.early_access_redemptions e where e.user_id = v_user
    ),
    'avisosPorEmail', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'noticeId', n.notice_id, 'sentAt', n.sent_at
      ) order by n.sent_at), '[]'::jsonb)
      from public.email_notice_sends n where n.user_id = v_user
    ),
    'emailsDeNotificacao', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'type', m.type, 'sentAt', m.sent_at
      ) order by m.sent_at), '[]'::jsonb)
      from public.notification_email_sends m where m.user_id = v_user
    )
  );
end;
$$;
--> statement-breakpoint
revoke all on function app.export_my_restricted_data() from public, anon;
--> statement-breakpoint
grant execute on function app.export_my_restricted_data() to authenticated;
