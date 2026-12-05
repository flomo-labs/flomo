-- Ajustes da 0039 (#231), apontados na revisão do PR 476. Só substitui uma
-- função e fecha um privilégio; nenhuma tabela muda. A 0039 já foi aplicada e
-- não é editada. Compatível com o código em produção.
--
-- 1) A 0039 comparava só os números X.Y.Z, então voltar de `1.0.0` para
--    `1.0.0-rc.1` (mesmos números) sobrescrevia o registro. Agora, com os
--    mesmos números, a versão final vale mais que a de pré-lançamento
--    (regra do SemVer) e o registro não volta para a de pré-lançamento. Entre
--    duas de pré-lançamento com os mesmos números a ordem não é definida e
--    vale a gravada por último.
-- 2) A função de gatilho, como as da 0002, não é chamada por ninguém.
-- Correção do cabeçalho da 0039: ela criou uma função e DOIS gatilhos
-- (`app_version_seen_set_updated_at` e `app_version_seen_keep_newest`).
create or replace function app.app_version_seen_keep_newest()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  old_numbers int[] := string_to_array(split_part(old.version, '-', 1), '.')::int[];
  new_numbers int[] := string_to_array(split_part(new.version, '-', 1), '.')::int[];
begin
  if new_numbers < old_numbers
     or (new_numbers = old_numbers
         and position('-' in old.version) = 0
         and position('-' in new.version) > 0) then
    new.version := old.version;
  end if;
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function app.app_version_seen_keep_newest() from public;
