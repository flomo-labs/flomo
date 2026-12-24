CREATE TABLE "comment_attempts" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "comment_attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "comment_limits" (
	"window_seconds" integer PRIMARY KEY NOT NULL,
	"max_count" integer NOT NULL,
	CONSTRAINT "comment_limits_window_positive" CHECK ("comment_limits"."window_seconds" > 0),
	CONSTRAINT "comment_limits_max_positive" CHECK ("comment_limits"."max_count" > 0)
);
--> statement-breakpoint
ALTER TABLE "comment_limits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "comment_attempts" ADD CONSTRAINT "comment_attempts_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "comment_attempts_user_created_idx" ON "comment_attempts" USING btree ("user_id","created_at");
--> statement-breakpoint
-- Limite de publicações (#820). Só acrescenta, e sem linha em `comment_limits`
-- nada muda para o código em produção. Tudo a partir daqui foi escrito à mão.
-- Só o gatilho (security definer) lê e grava estas tabelas.
revoke all on table public.comment_limits from authenticated, anon;
--> statement-breakpoint
revoke all on table public.comment_attempts from authenticated, anon;
--> statement-breakpoint
-- app.comments_rate_limit: antes de publicar um comentário, confere o limite da
-- pessoa em cada janela de `comment_limits` e registra a tentativa.
--
-- - Só vale quando o papel da sessão é `authenticated` (o do cliente, via
--   withUser): migrations, seeds e rotinas de manutenção não são limitadas.
-- - Só conta publicação nova. Editar e apagar não passam por aqui.
-- - Comentar e apagar em ciclo conta cada publicação.
-- - A trava por pessoa (advisory lock da transação) impede que dois pedidos
--   simultâneos passem juntos pelo limite.
-- - Acima do limite: recusa (CL001). Sem nenhuma janela configurada: não limita,
--   para o merge não derrubar os comentários antes de os valores serem gravados.
create function app.comments_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit record;
  v_longest integer;
begin
  if current_setting('role') <> 'authenticated' then
    return new;
  end if;

  select max(window_seconds) into v_longest from public.comment_limits;
  if v_longest is null then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 820));

  for v_limit in select window_seconds, max_count from public.comment_limits loop
    if (
      select count(*) from public.comment_attempts a
      where a.user_id = new.user_id
        and a.created_at > now() - make_interval(secs => v_limit.window_seconds)
    ) >= v_limit.max_count then
      raise exception 'comment rate limit exceeded'
        using errcode = 'CL001';
    end if;
  end loop;

  delete from public.comment_attempts a
  where a.user_id = new.user_id
    and a.created_at <= now() - make_interval(secs => v_longest);
  insert into public.comment_attempts (user_id) values (new.user_id);
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function app.comments_rate_limit() from public;
--> statement-breakpoint
create trigger comments_rate_limit
before insert on public.comments
for each row execute function app.comments_rate_limit();
