ALTER TABLE "account_privacy" ADD COLUMN "library_open" boolean;--> statement-breakpoint
ALTER TABLE "account_privacy" ADD COLUMN "library_show_ratings" boolean;
--> statement-breakpoint
-- Escrito à mão daqui para baixo (#759, épica #758). Só acrescenta colunas
-- anuláveis e uma função de leitura; compatível com o código em produção.
-- Sem tabela nova: os grants de `account_privacy` (0054) já cobrem as colunas.

-- app.library_access: o que a pessoa logada pode ver da biblioteca de
-- `p_owner`. Sempre devolve uma linha (sem logado, tudo falso).
--   can_view:     a própria pessoa sempre; os outros só se (1) não há
--                 bloqueio entre as duas, em nenhum sentido, (2) o perfil é
--                 público ou a pessoa logada segue com vínculo aceito (mesma
--                 regra de `app.profile_card`) e (3) a biblioteca está aberta:
--                 o interruptor gravado ou, se nulo, o padrão pela idade
--                 (aberta a partir dos 18 anos; fechada para menores e para
--                 quem não informou a data).
--   show_ratings: só com can_view; a própria pessoa sempre; os outros só se
--                 `library_show_ratings` é verdadeiro (nulo = desligado).
-- Fechada por escolha, por idade, por perfil privado ou por bloqueio dá o
-- mesmo resultado (falso): quem pergunta não distingue o motivo. Idade e
-- interruptores nunca saem daqui.
create function app.library_access(p_owner uuid)
returns table (can_view boolean, show_ratings boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with viewer as (
    select app.current_user_id() as id
  ),
  owner_profile as (
    select p.id, p.is_private from public.profiles p where p.id = p_owner
  ),
  settings as (
    select a.library_open, a.library_show_ratings,
      coalesce(a.birth_date <= (current_date - interval '18 years')::date, false) as adult
    from public.account_privacy a
    where a.user_id = p_owner
  ),
  calc as (
    select
      v.id is not null and o.id is not null and (
        v.id = o.id
        or (
          not exists (
            select 1 from public.blocks b
            where (b.blocker_id = v.id and b.blocked_id = o.id)
               or (b.blocker_id = o.id and b.blocked_id = v.id)
          )
          and (
            not o.is_private
            or exists (
              select 1 from public.follows f
              where f.follower_id = v.id
                and f.followee_id = o.id
                and f.status = 'accepted'
            )
          )
          and coalesce((select s.library_open from settings s),
                       (select s.adult from settings s),
                       false)
        )
      ) as can_view,
      v.id is not null and v.id = o.id as is_owner,
      coalesce((select s.library_show_ratings from settings s), false) as ratings_on
    from viewer v
    left join owner_profile o on true
  )
  select c.can_view, c.can_view and (c.is_owner or c.ratings_on)
  from calc c
$$;
--> statement-breakpoint
-- Só o app (papel `authenticated`) chama; visitante e `anon` não.
revoke all on function app.library_access(uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.library_access(uuid) to authenticated;
