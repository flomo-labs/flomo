CREATE TABLE "import_job_chunks" (
	"batch_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"user_id" uuid NOT NULL,
	"entries" jsonb NOT NULL,
	CONSTRAINT "import_job_chunks_batch_id_position_pk" PRIMARY KEY("batch_id","position"),
	CONSTRAINT "import_job_chunks_position" CHECK ("import_job_chunks"."position" >= 0),
	CONSTRAINT "import_job_chunks_entries" CHECK (jsonb_typeof("import_job_chunks"."entries") = 'array')
);
--> statement-breakpoint
ALTER TABLE "import_job_chunks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "import_jobs" (
	"batch_id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"status" text DEFAULT 'uploading' NOT NULL,
	"total_items" integer NOT NULL,
	"done_items" integer DEFAULT 0 NOT NULL,
	"lease_until" timestamp with time zone,
	"attempts" smallint DEFAULT 0 NOT NULL,
	"error_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "import_jobs_status" CHECK ("import_jobs"."status" in ('uploading', 'queued', 'done', 'failed')),
	CONSTRAINT "import_jobs_counts" CHECK ("import_jobs"."total_items" > 0 and "import_jobs"."done_items" >= 0 and "import_jobs"."done_items" <= "import_jobs"."total_items" and "import_jobs"."attempts" >= 0),
	CONSTRAINT "import_jobs_error_code" CHECK ("import_jobs"."error_code" is null or "import_jobs"."error_code" ~ '^[A-Z][A-Z_]{0,39}$')
);
--> statement-breakpoint
ALTER TABLE "import_jobs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "import_job_chunks" ADD CONSTRAINT "import_job_chunks_batch_id_import_jobs_batch_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."import_jobs"("batch_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_job_chunks" ADD CONSTRAINT "import_job_chunks_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_batch_id_import_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."import_batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "import_jobs_user_active_unique" ON "import_jobs" USING btree ("user_id") WHERE "import_jobs"."status" in ('uploading', 'queued');--> statement-breakpoint
CREATE POLICY "import_job_chunks_all_own" ON "import_job_chunks" AS PERMISSIVE FOR ALL TO "authenticated" USING ("import_job_chunks"."user_id" = (select app.current_user_id())) WITH CHECK ("import_job_chunks"."user_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "import_jobs_all_own" ON "import_jobs" AS PERMISSIVE FOR ALL TO "authenticated" USING ("import_jobs"."user_id" = (select app.current_user_id())) WITH CHECK ("import_jobs"."user_id" = (select app.current_user_id()));
--> statement-breakpoint
-- Privilégios (#98): só a própria pessoa (RLS). Visitante não importa.
revoke all on table public.import_jobs from anon, authenticated;
--> statement-breakpoint
grant select, insert, update, delete on table public.import_jobs to authenticated;
--> statement-breakpoint
revoke all on table public.import_job_chunks from anon, authenticated;
--> statement-breakpoint
grant select, insert, delete on table public.import_job_chunks to authenticated;
--> statement-breakpoint
-- app.notification_import_done: avisa a própria pessoa de que a importação
-- dela terminou (#580). Só vale para lote dela já concluído, e chamar de novo
-- não duplica o aviso não lido. A criação continua passando por
-- `app.notification_create`, que respeita a preferência da pessoa.
create function app.notification_import_done(p_batch uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
begin
  if exists (
    select 1 from public.import_batches b
    where b.id = p_batch and b.user_id = v_user and b.status = 'applied'
  ) then
    perform app.notification_create(
      v_user, 'import_done', null, 'import', p_batch, 'import:' || p_batch
    );
  end if;
end;
$$;
--> statement-breakpoint
revoke execute on function app.notification_import_done(uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.notification_import_done(uuid) to authenticated;
--> statement-breakpoint
-- app.import_jobs_stalled: para a rotina que retoma a fila, que não tem
-- usuário. Devolve só o lote e o dono dos envios parados (na fila e sem
-- ninguém gravando), e antes encerra os abandonados há mais de 7 dias,
-- apagando os itens guardados. A gravação continua em nome da pessoa, sob o
-- RLS dela. Só o app executa.
create function app.import_jobs_stalled(p_limit integer)
returns table (batch_id uuid, user_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  delete from public.import_job_chunks c
    using public.import_jobs j
    where c.batch_id = j.batch_id and j.status in ('uploading', 'queued')
      and j.updated_at < now() - interval '7 days';
  with expired as (
    update public.import_jobs
      set status = 'failed', error_code = 'EXPIRED', lease_until = null,
        updated_at = now()
      where status in ('uploading', 'queued')
        and updated_at < now() - interval '7 days'
      returning batch_id
  )
  update public.import_batches b
    set status = 'failed', finished_at = now()
    from expired e
    where b.id = e.batch_id and b.status = 'applying';
  return query
    select j.batch_id, j.user_id from public.import_jobs j
    where j.status = 'queued'
      and (j.lease_until is null or j.lease_until < now())
    order by j.updated_at
    limit least(greatest(p_limit, 0), 20);
end;
$$;
--> statement-breakpoint
revoke execute on function app.import_jobs_stalled(integer) from public, anon, authenticated;
--> statement-breakpoint
grant execute on function app.import_jobs_stalled(integer) to flomo_app;
