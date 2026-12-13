# Consulta de usuários ativos

Consulta somente leitura para ver quantos usuários usaram o Flomo nos últimos 1, 7 e 30 dias. Rodar no SQL Editor do Supabase (projeto flomo-dev para testar; produção só com decisão do responsável). Não altera dados e não grava nada.

## Duas medidas

- **Atividade real** (principal): o usuário fez algo na biblioteca (marcou visto, mudou status ou nota). É o que `last_sign_in_at` não pega, porque a sessão dura semanas sem novo login.
- **Login** (referência): `auth.users.last_sign_in_at`. Só conta quem entrou de novo, então subestima.

Limite: quem apenas navega (busca, Descobrir, Seguintes) sem registrar nada não aparece na atividade real. Medir isso exigiria registrar acessos, o que não existe hoje.

Importações em massa criam muitas linhas de uma vez; por isso as linhas com `import_batch_id` não contam como atividade.

## Consulta

```sql
with atividade as (
  select user_id, updated_at as quando from public.user_titles
  union all
  select user_id, created_at from public.watch_events where import_batch_id is null
  union all
  select user_id, created_at from public.user_episode_progress
),
ultima as (
  select user_id, max(quando) as ultima from atividade group by user_id
)
select
  (select count(*) from ultima where ultima >= now() - interval '1 day')  as ativos_1d,
  (select count(*) from ultima where ultima >= now() - interval '7 days') as ativos_7d,
  (select count(*) from ultima where ultima >= now() - interval '30 days') as ativos_30d,
  (select count(*) from auth.users where last_sign_in_at >= now() - interval '1 day')   as login_1d,
  (select count(*) from auth.users where last_sign_in_at >= now() - interval '7 days')  as login_7d,
  (select count(*) from auth.users where last_sign_in_at >= now() - interval '30 days') as login_30d,
  (select count(*) from auth.users) as total;
```

Observação: `user_titles.updated_at` também muda por importação e por ajustes automáticos; se os números parecerem altos demais logo após uma importação, compare com `login_*`.
