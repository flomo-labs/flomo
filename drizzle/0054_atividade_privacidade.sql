CREATE TABLE "account_privacy" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"birth_date" date,
	"share_watched" boolean,
	"share_ratings" boolean,
	"share_likes" boolean,
	"share_comments" boolean,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "account_privacy_birth_date" CHECK ("account_privacy"."birth_date" is null or "account_privacy"."birth_date" >= date '1900-01-01')
);
--> statement-breakpoint
ALTER TABLE "account_privacy" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "account_privacy" ADD CONSTRAINT "account_privacy_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "account_privacy_all_own" ON "account_privacy" AS PERMISSIVE FOR ALL TO "authenticated" USING ("account_privacy"."user_id" = (select app.current_user_id())) WITH CHECK ("account_privacy"."user_id" = (select app.current_user_id()));
--> statement-breakpoint
-- Escrito à mão daqui para baixo (#719, ADR-005). Só acrescenta: tabela,
-- função e linha de funcionalidade novas; compatível com o código em produção.

-- Grants (AGENTS.md, "Grants on new tables (#98)"): o app lê, cria e troca a
-- própria linha (nunca apaga: ela morre com o perfil). Sem `anon`.
grant select, insert, update on table public.account_privacy to authenticated;
--> statement-breakpoint
revoke all on table public.account_privacy from anon;
--> statement-breakpoint
create trigger account_privacy_set_updated_at
before update on public.account_privacy
for each row execute function app.set_updated_at();
--> statement-breakpoint
-- O que a pessoa compartilha de fato: o interruptor gravado ou, se nulo, o
-- padrão pela idade (ligado a partir dos 18 anos; desligado para menores e
-- para quem não informou a data). Quem não tem linha cai no padrão. Só as
-- funções de leitura da atividade (#720) a usam, como dono; não é entregue a
-- ninguém, porque revelaria a idade por inferência.
create function app.activity_sharing_of(p_user uuid)
returns table (
  share_watched boolean,
  share_ratings boolean,
  share_likes boolean,
  share_comments boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with p as (
    select a.birth_date, a.share_watched, a.share_ratings, a.share_likes, a.share_comments
    from public.account_privacy a
    where a.user_id = p_user
  ),
  adult as (
    select coalesce(
      (select p.birth_date <= (current_date - interval '18 years')::date from p),
      false
    ) as v
  )
  select
    coalesce((select p.share_watched from p), adult.v),
    coalesce((select p.share_ratings from p), adult.v),
    coalesce((select p.share_likes from p), adult.v),
    coalesce((select p.share_comments from p), adult.v)
  from adult
$$;
--> statement-breakpoint
revoke all on function app.activity_sharing_of(uuid) from public, anon, authenticated;
--> statement-breakpoint
-- Chave da funcionalidade (acesso antecipado, #449): nasce desligada; quem
-- administra libera em /admin.
INSERT INTO "early_access_features" ("key", "name", "description", "state")
VALUES (
  'atividade-amigos',
  'Atividade dos amigos',
  'Ver o que as pessoas que você segue assistem, no drawer, no Descobrir e na tela do título.',
  'off'
)
ON CONFLICT ("key") DO NOTHING;
