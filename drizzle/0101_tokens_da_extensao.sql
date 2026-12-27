CREATE TABLE "extension_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "extension_tokens_name_length" CHECK (char_length("extension_tokens"."name") between 1 and 40),
	CONSTRAINT "extension_tokens_hash_format" CHECK ("extension_tokens"."token_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "extension_tokens" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "extension_tokens" ADD CONSTRAINT "extension_tokens_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "extension_tokens_hash_uniq" ON "extension_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "extension_tokens_user_idx" ON "extension_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE POLICY "extension_tokens_select_own" ON "extension_tokens" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("extension_tokens"."user_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "extension_tokens_insert_own" ON "extension_tokens" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("extension_tokens"."user_id" = (select app.current_user_id()) and "extension_tokens"."revoked_at" is null);--> statement-breakpoint
CREATE POLICY "extension_tokens_revoke_own" ON "extension_tokens" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ("extension_tokens"."user_id" = (select app.current_user_id())) WITH CHECK ("extension_tokens"."user_id" = (select app.current_user_id()) and "extension_tokens"."revoked_at" is not null);
--> statement-breakpoint
-- Escrito à mão (#225, épica #1067). Tokens da extensão de navegador. Só
-- acrescenta tabela e função, compatível com o código em produção. O dono lê,
-- cria e revoga os próprios tokens, sem apagar nem mudar outra coluna.
revoke all on table public.extension_tokens from authenticated, anon;
--> statement-breakpoint
grant select, insert, update (revoked_at) on public.extension_tokens to authenticated;
--> statement-breakpoint
-- A rota da extensão não tem sessão: ela apresenta o hash do token e recebe o
-- dono, ou nulo se o token não existe ou foi revogado. Registra o uso. Só o
-- usuário do servidor (`flomo_app`) executa.
create function app.use_extension_token(p_token_hash text)
returns uuid
language sql
volatile
security definer
set search_path = ''
as $$
  update public.extension_tokens
  set last_used_at = now()
  where token_hash = p_token_hash and revoked_at is null
  returning user_id
$$;
--> statement-breakpoint
revoke execute on function app.use_extension_token(text) from public, anon, authenticated;
--> statement-breakpoint
grant execute on function app.use_extension_token(text) to flomo_app;
