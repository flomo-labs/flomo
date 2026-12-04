-- Última versão do app vista por conta, para o diálogo "O que há de novo"
-- (#231). Só acrescenta: tabela nova, vazia, uma função e um gatilho novos,
-- mais o GRANT da tabela (#98). Nenhuma tela nem rota lê ou grava nela ainda;
-- sem linha, a conta nunca viu versão nenhuma. Compatível com o código em
-- produção.
--
-- Tudo abaixo do último CREATE POLICY foi escrito à mão (o drizzle-kit só gera
-- o que está acima).
CREATE TABLE "app_version_seen" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"version" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_version_seen_version_format" CHECK ("app_version_seen"."version" ~ '^[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}(-[0-9A-Za-z.-]{1,30})?$')
);
--> statement-breakpoint
ALTER TABLE "app_version_seen" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app_version_seen" ADD CONSTRAINT "app_version_seen_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "app_version_seen_all_own" ON "app_version_seen" AS PERMISSIVE FOR ALL TO "authenticated" USING ("app_version_seen"."user_id" = (select app.current_user_id())) WITH CHECK ("app_version_seen"."user_id" = (select app.current_user_id()));
--> statement-breakpoint
-- updated_at mantido pelo banco, com a mesma função de profiles.
create trigger app_version_seen_set_updated_at
before update on public.app_version_seen
for each row execute function app.set_updated_at();
--> statement-breakpoint
-- O registro nunca volta para uma versão menor (ex.: rollback de deploy): ao
-- alterar, se a versão nova (só os números X.Y.Z, sem sufixo) for menor que a
-- gravada, a gravada fica. Gravar a mesma versão, ou uma menor, não dá erro.
-- Função comum (sem security definer): roda com os privilégios de quem altera,
-- sob a RLS da tabela.
create function app.app_version_seen_keep_newest()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if string_to_array(split_part(new.version, '-', 1), '.')::int[]
     < string_to_array(split_part(old.version, '-', 1), '.')::int[] then
    new.version := old.version;
  end if;
  return new;
end;
$$;
--> statement-breakpoint
create trigger app_version_seen_keep_newest
before update of version on public.app_version_seen
for each row execute function app.app_version_seen_keep_newest();
--> statement-breakpoint
-- Privilégios na mesma migration (sem TRUNCATE, TRIGGER e REFERENCES, como na
-- 0018): o dono lê, cria, altera e apaga a própria linha; a policy
-- `app_version_seen_all_own` limita às linhas dele. Anônimo não toca.
grant select, insert, update, delete on table public.app_version_seen to authenticated;
