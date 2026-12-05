-- Backfill da última versão vista (#491). As contas criadas antes do "O que há
-- de novo" (#230, #231) não têm linha em `app_version_seen`, então o diálogo
-- nunca abria para elas. Aqui cada conta que já concluiu a configuração inicial
-- (handle definitivo, ou seja, sem o prefixo provisório `u_`) passa a ter a
-- 0.12.4, a última versão lançada antes do recurso, como vista: na primeira
-- entrada depois da atualização elas veem as novidades da versão nova.
--
-- Só acrescenta linhas: nada é apagado nem alterado, e `on conflict do nothing`
-- deixa intactas as linhas que já existem, então rodar de novo não muda nada.
-- Contas ainda sem handle definitivo ficam de fora: elas ganham a linha ao
-- concluir a configuração. Compatível com o código em produção, que não lê a
-- tabela.
insert into public.app_version_seen (user_id, version)
select p.id, '0.12.4'
from public.profiles p
where p.handle not like 'u\_%'
on conflict (user_id) do nothing;
