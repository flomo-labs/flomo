-- Feedback e sinais de uso do acesso antecipado (#645). Só acrescenta duas
-- tabelas, seus gatilhos e uma função, sem mudar nada existente: compatível
-- com o código em produção. Tudo depois da última policy foi escrito à mão.
CREATE TABLE "feature_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"feature_key" text NOT NULL,
	"kind" text NOT NULL,
	"rating" smallint,
	"comment" text,
	"would_use_weekly" text,
	"extra_answer" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feature_feedback_kind" CHECK ("feature_feedback"."kind" in ('card', 'button')),
	CONSTRAINT "feature_feedback_rating" CHECK ("feature_feedback"."rating" between 1 and 5),
	CONSTRAINT "feature_feedback_comment" CHECK (char_length("feature_feedback"."comment") between 1 and 1000),
	CONSTRAINT "feature_feedback_would_use" CHECK ("feature_feedback"."would_use_weekly" in ('yes', 'maybe', 'no')),
	CONSTRAINT "feature_feedback_extra" CHECK (char_length("feature_feedback"."extra_answer") between 1 and 40)
);
--> statement-breakpoint
ALTER TABLE "feature_feedback" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "feature_usage_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"feature_key" text NOT NULL,
	"event" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feature_usage_events_event" CHECK ("feature_usage_events"."event" in ('activated', 'completed', 'abandoned', 'undone'))
);
--> statement-breakpoint
ALTER TABLE "feature_usage_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "feature_feedback" ADD CONSTRAINT "feature_feedback_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feature_feedback" ADD CONSTRAINT "feature_feedback_feature_key_early_access_features_key_fk" FOREIGN KEY ("feature_key") REFERENCES "public"."early_access_features"("key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feature_usage_events" ADD CONSTRAINT "feature_usage_events_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feature_usage_events" ADD CONSTRAINT "feature_usage_events_feature_key_early_access_features_key_fk" FOREIGN KEY ("feature_key") REFERENCES "public"."early_access_features"("key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "feature_feedback_card_uq" ON "feature_feedback" USING btree ("user_id","feature_key") WHERE "feature_feedback"."kind" = 'card';--> statement-breakpoint
CREATE INDEX "feature_feedback_feature_created_idx" ON "feature_feedback" USING btree ("feature_key","created_at");--> statement-breakpoint
CREATE INDEX "feature_feedback_user_idx" ON "feature_feedback" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "feature_usage_events_feature_idx" ON "feature_usage_events" USING btree ("feature_key","event");--> statement-breakpoint
CREATE INDEX "feature_usage_events_user_idx" ON "feature_usage_events" USING btree ("user_id");--> statement-breakpoint
CREATE POLICY "feature_feedback_select_own_or_admin" ON "feature_feedback" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("feature_feedback"."user_id" = (select app.current_user_id()) or (select app.is_admin()));--> statement-breakpoint
CREATE POLICY "feature_feedback_insert_own" ON "feature_feedback" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("feature_feedback"."user_id" = (select app.current_user_id()) and app.feature_enabled("feature_feedback"."feature_key"));--> statement-breakpoint
CREATE POLICY "feature_feedback_delete_own" ON "feature_feedback" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("feature_feedback"."user_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "feature_usage_events_select_own_or_admin" ON "feature_usage_events" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("feature_usage_events"."user_id" = (select app.current_user_id()) or (select app.is_admin()));--> statement-breakpoint
CREATE POLICY "feature_usage_events_insert_own" ON "feature_usage_events" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("feature_usage_events"."user_id" = (select app.current_user_id()) and app.feature_enabled("feature_usage_events"."feature_key"));--> statement-breakpoint
CREATE POLICY "feature_usage_events_delete_own" ON "feature_usage_events" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("feature_usage_events"."user_id" = (select app.current_user_id()));
--> statement-breakpoint
-- Ninguém edita uma resposta nem um evento. O revoke antes tira os privilégios
-- padrão que alguns projetos dão a `anon` e `authenticated`.
revoke all on table public.feature_feedback, public.feature_usage_events from authenticated, anon;
--> statement-breakpoint
grant select, insert, delete on table public.feature_feedback to authenticated;
--> statement-breakpoint
grant select, insert, delete on table public.feature_usage_events to authenticated;
--> statement-breakpoint
-- Conta banida não cria conteúdo (0091).
create trigger feature_feedback_block_banned
  before insert on public.feature_feedback
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
create trigger feature_usage_events_block_banned
  before insert on public.feature_usage_events
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
-- Resumo de uma funcionalidade para quem administra (os demais recebem 42501).
-- Só contagens e médias. Cada pessoa conta uma vez: valem a última nota e a
-- última resposta sobre uso semanal dela.
create function app.feature_feedback_summary(p_feature_key text)
returns table (
  members integer,
  activated integer,
  completed integer,
  undone integer,
  responses integer,
  respondents integer,
  rating_average numeric,
  rating_median numeric,
  weekly_yes_percent numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.is_admin() then
    raise exception 'admin required' using errcode = '42501';
  end if;
  return query
    with used as (
      select
        (count(distinct e.user_id) filter (where e.event = 'activated'))::integer as activated,
        (count(distinct e.user_id) filter (where e.event = 'completed'))::integer as completed,
        (count(distinct e.user_id) filter (where e.event = 'undone'))::integer as undone
      from public.feature_usage_events e
      where e.feature_key = p_feature_key
    ),
    answers as (
      select
        count(*)::integer as responses,
        count(distinct f.user_id)::integer as respondents
      from public.feature_feedback f
      where f.feature_key = p_feature_key
    ),
    ratings as (
      select distinct on (f.user_id) f.rating
      from public.feature_feedback f
      where f.feature_key = p_feature_key and f.rating is not null
      order by f.user_id, f.created_at desc, f.id
    ),
    weekly as (
      select distinct on (f.user_id) f.would_use_weekly
      from public.feature_feedback f
      where f.feature_key = p_feature_key and f.would_use_weekly is not null
      order by f.user_id, f.created_at desc, f.id
    )
    select
      (select count(*)::integer from public.early_access_members),
      u.activated,
      u.completed,
      u.undone,
      a.responses,
      a.respondents,
      (select round(avg(r.rating), 2) from ratings r),
      (select (percentile_cont(0.5) within group (order by r.rating))::numeric from ratings r),
      (select round(100.0 * count(*) filter (where w.would_use_weekly = 'yes') / nullif(count(*), 0), 1) from weekly w)
    from used u, answers a;
end;
$$;
--> statement-breakpoint
revoke execute on function app.feature_feedback_summary(text) from public, anon;
--> statement-breakpoint
grant execute on function app.feature_feedback_summary(text) to authenticated;
