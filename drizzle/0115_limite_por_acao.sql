CREATE TABLE "action_attempts" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"action" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "action_attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "action_limits" (
	"action" text NOT NULL,
	"window_seconds" integer NOT NULL,
	"max_count" integer NOT NULL,
	CONSTRAINT "action_limits_action_window_seconds_pk" PRIMARY KEY("action","window_seconds"),
	CONSTRAINT "action_limits_window_positive" CHECK ("action_limits"."window_seconds" > 0),
	CONSTRAINT "action_limits_max_positive" CHECK ("action_limits"."max_count" > 0)
);
--> statement-breakpoint
ALTER TABLE "action_limits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "action_attempts" ADD CONSTRAINT "action_attempts_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "action_attempts_user_action_created_idx" ON "action_attempts" USING btree ("user_id","action","created_at");--> statement-breakpoint
-- Limite por ação (#751). Só acrescenta, e sem linha em `action_limits` nada é
-- limitado no banco. Tudo a partir daqui foi escrito à mão.
-- Só a função (security definer) lê e grava estas tabelas.
revoke all on table public.action_limits from authenticated, anon;
--> statement-breakpoint
revoke all on table public.action_attempts from authenticated, anon;
--> statement-breakpoint
revoke all on sequence public.action_attempts_id_seq from authenticated, anon;
--> statement-breakpoint
-- app.consume_action_limit: gasta um uso da ação para quem chama. Devolve falso,
-- sem registrar, quando alguma janela de `action_limits` já está cheia.
--
-- - A pessoa vem das claims (app.current_user_id), nunca de parâmetro, então o
--   cliente só consegue gastar o próprio limite.
-- - Ação sem nenhuma janela configurada: devolve verdadeiro e não grava nada,
--   então um nome inventado não faz a tabela crescer.
-- - A trava por pessoa (advisory lock da transação) impede que dois pedidos
--   simultâneos passem juntos pelo limite.
create function app.consume_action_limit(p_action text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  v_limit record;
  v_longest integer;
begin
  if v_user is null then
    return false;
  end if;

  select max(window_seconds) into v_longest
  from public.action_limits
  where action = p_action;
  if v_longest is null then
    return true;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 751));

  for v_limit in
    select window_seconds, max_count from public.action_limits
    where action = p_action
  loop
    if (
      select count(*) from public.action_attempts a
      where a.user_id = v_user
        and a.action = p_action
        and a.created_at > now() - make_interval(secs => v_limit.window_seconds)
    ) >= v_limit.max_count then
      return false;
    end if;
  end loop;

  delete from public.action_attempts a
  where a.user_id = v_user
    and a.action = p_action
    and a.created_at <= now() - make_interval(secs => v_longest);
  insert into public.action_attempts (user_id, action) values (v_user, p_action);
  return true;
end;
$$;
--> statement-breakpoint
revoke execute on function app.consume_action_limit(text) from public;
--> statement-breakpoint
grant execute on function app.consume_action_limit(text) to authenticated;
