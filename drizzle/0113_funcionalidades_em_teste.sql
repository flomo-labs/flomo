-- Funcionalidades que estão em teste para quem chama (#646). Só acrescenta uma
-- função, compatível com o código em produção. Quem não administra não lê
-- `early_access_features`, e `app.feature_enabled` não separa o que está em
-- teste do que já foi liberado para todos.
create function app.early_access_features_in_test()
returns table (key text, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.key, f.name
  from public.early_access_features f
  where f.state = 'early_access'
    and exists (
      select 1 from public.early_access_members m
      where m.user_id = app.current_user_id()
    )
  order by f.name, f.key
$$;
--> statement-breakpoint
revoke execute on function app.early_access_features_in_test() from public, anon;
--> statement-breakpoint
grant execute on function app.early_access_features_in_test() to authenticated;
