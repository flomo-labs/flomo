-- Denúncias (#795, parte da moderação #89). Só acrescenta: três tabelas novas
-- e uma função nova; nada que roda hoje muda e nenhuma tela chama a função
-- ainda (compatível com o código em produção).
--
-- Sem nenhuma linha em `report_limits`, a função recusa (falha fechada, RP002):
-- é preciso gravar os valores em cada ambiente por SQL. Tudo abaixo da última
-- policy foi escrito à mão.
CREATE TABLE "report_attempts" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "report_attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "report_limits" (
	"window_seconds" integer PRIMARY KEY NOT NULL,
	"max_count" integer NOT NULL,
	CONSTRAINT "report_limits_window_positive" CHECK ("report_limits"."window_seconds" > 0),
	CONSTRAINT "report_limits_max_positive" CHECK ("report_limits"."max_count" > 0)
);
--> statement-breakpoint
ALTER TABLE "report_limits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_id" uuid NOT NULL,
	"target_type" text NOT NULL,
	"target_id" uuid NOT NULL,
	"target_user_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"details" text,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reports_reporter_target_unique" UNIQUE("reporter_id","target_type","target_id"),
	CONSTRAINT "reports_target_type" CHECK ("reports"."target_type" in ('comment', 'profile')),
	CONSTRAINT "reports_reason" CHECK ("reports"."reason" in ('spam', 'harassment', 'hate', 'sexual', 'violence', 'other')),
	CONSTRAINT "reports_status" CHECK ("reports"."status" in ('open', 'resolved', 'dismissed')),
	CONSTRAINT "reports_details" CHECK ("reports"."details" is null or (char_length("reports"."details") between 1 and 500 and "reports"."details" ~ '[^[:space:]]'))
);
--> statement-breakpoint
ALTER TABLE "reports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "report_attempts" ADD CONSTRAINT "report_attempts_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "report_attempts_user_created_idx" ON "report_attempts" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "reports_status_created_idx" ON "reports" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "reports_target_idx" ON "reports" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE POLICY "reports_select_own_or_admin" ON "reports" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("reports"."reporter_id" = (select app.current_user_id()) or (select app.is_admin()));
--> statement-breakpoint
-- Denúncias: o cliente só lê (as próprias; admin, todas). Gravar é só pela
-- função abaixo, então o cliente não tem INSERT, UPDATE nem DELETE, mesmo que o
-- ambiente conceda privilégios padrão a tabelas novas. Nunca `anon`.
revoke all on table public.reports from anon;
--> statement-breakpoint
revoke insert, update, delete on table public.reports from authenticated;
--> statement-breakpoint
grant select on table public.reports to authenticated;
--> statement-breakpoint
-- Tabelas internas: só a função (security definer) lê e grava.
revoke all on table public.report_limits from authenticated, anon;
--> statement-breakpoint
revoke all on table public.report_attempts from authenticated, anon;
--> statement-breakpoint
-- app.report_submit: grava a denúncia de um comentário ou de um perfil em nome
-- de quem está logado.
--
-- Devolve `true` se a denúncia ficou registrada (ou já existia: repetir não cria
-- linha nem gasta limite) e `false` se o alvo não existe ou não pode ser visto
-- por quem denuncia. As duas causas dão a mesma resposta, então nada revela
-- bloqueio, perfil privado ou comentário removido. O alvo é "visível" pela
-- mesma regra da leitura: comentário publicado de autor que não está oculto a
-- quem denuncia (`app.comment_hidden_author_ids`: bloqueou quem denuncia, ou
-- perfil privado sem follow aceito); perfil que não está oculto. Quem
-- denuncia pode ter bloqueado o alvo. Não dá para denunciar a si mesmo.
--
-- Limite por pessoa (janelas de `report_limits`, valores fora do repositório):
-- cada tentativa conta, inclusive a de alvo inexistente, para não servir de
-- sonda. Acima do limite: RP001 (a transação é desfeita, nada é gravado); sem
-- limite configurado: RP002. A trava por pessoa (advisory lock) impede que dois
-- pedidos simultâneos passem juntos pelo limite. Entrada inválida: 22023.
create function app.report_submit(
  p_target_type text,
  p_target_id uuid,
  p_reason text,
  p_details text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  v_details text := nullif(btrim(coalesce(p_details, '')), '');
  v_limit record;
  v_longest integer;
  v_target_user uuid;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_target_type is null or p_target_type not in ('comment', 'profile')
     or p_target_id is null
     or p_reason is null
     or p_reason not in ('spam', 'harassment', 'hate', 'sexual', 'violence', 'other')
     or (v_details is not null and char_length(v_details) > 500) then
    raise exception 'invalid report' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 89));

  if exists (
    select 1 from public.reports r
    where r.reporter_id = v_user
      and r.target_type = p_target_type
      and r.target_id = p_target_id
  ) then
    return true;
  end if;

  select max(window_seconds) into v_longest from public.report_limits;
  if v_longest is null then
    raise exception 'report limit is not configured' using errcode = 'RP002';
  end if;
  for v_limit in select window_seconds, max_count from public.report_limits loop
    if (
      select count(*) from public.report_attempts a
      where a.user_id = v_user
        and a.created_at > now() - make_interval(secs => v_limit.window_seconds)
    ) >= v_limit.max_count then
      raise exception 'report rate limit exceeded' using errcode = 'RP001';
    end if;
  end loop;
  delete from public.report_attempts a
  where a.user_id = v_user
    and a.created_at <= now() - make_interval(secs => v_longest);
  insert into public.report_attempts (user_id) values (v_user);

  if p_target_type = 'comment' then
    select c.user_id into v_target_user
    from public.comments c
    where c.id = p_target_id
      and c.moderation_status = 'published'
      and c.user_id <> v_user
      and not exists (
        select 1 from app.comment_hidden_author_ids() h(id)
        where h.id = c.user_id
      );
  else
    select p.id into v_target_user
    from public.profiles p
    where p.id = p_target_id
      and p.id <> v_user
      and not exists (
        select 1 from app.comment_hidden_author_ids() h(id)
        where h.id = p.id
      );
  end if;
  if v_target_user is null then
    return false;
  end if;

  insert into public.reports (reporter_id, target_type, target_id, target_user_id, reason, details)
  values (v_user, p_target_type, p_target_id, v_target_user, p_reason, v_details)
  on conflict (reporter_id, target_type, target_id) do nothing;
  return true;
end;
$$;
--> statement-breakpoint
revoke execute on function app.report_submit(text, uuid, text, text) from public;
--> statement-breakpoint
grant execute on function app.report_submit(text, uuid, text, text) to authenticated;
