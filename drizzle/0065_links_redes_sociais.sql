-- Links de redes sociais do perfil (#630, épica #758). Só acrescenta uma
-- coluna com valor padrão e duas funções; compatível com o código em produção.
-- A função de validação vem antes da coluna porque a constraint a usa.

-- Forma da lista: um array de até 7 objetos { network, username } com redes
-- conhecidas (uma por rede) e nome de usuário curto. O formato de cada nome
-- de usuário vale só no app (`src/contracts/profile.ts`), para que acrescentar
-- uma rede não exija migration; aqui se barra o que não é essa forma (HTML,
-- endereços livres de tamanho absurdo, chaves extras).
create function app.social_links_valid(p_links jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p_links) = 'array'
    and jsonb_array_length(p_links) <= 7
    and not exists (
      select 1 from jsonb_array_elements(p_links) e(v)
      where jsonb_typeof(e.v) <> 'object'
         or (select count(*) from jsonb_object_keys(e.v)) <> 2
         or jsonb_typeof(e.v -> 'network') is distinct from 'string'
         or jsonb_typeof(e.v -> 'username') is distinct from 'string'
         or (e.v ->> 'network') not in
            ('instagram', 'x', 'facebook', 'tiktok', 'youtube', 'letterboxd', 'bluesky')
         or char_length(e.v ->> 'username') not between 1 and 253
         or (e.v ->> 'username') !~ '^[A-Za-z0-9._-]+$'
    )
    and (
      select count(distinct e.v ->> 'network')
      from jsonb_array_elements(p_links) e(v)
    ) = jsonb_array_length(p_links)
$$;
--> statement-breakpoint
revoke all on function app.social_links_valid(jsonb) from public, anon;
--> statement-breakpoint
grant execute on function app.social_links_valid(jsonb) to authenticated;
--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "social_links" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_social_links_valid" CHECK (app.social_links_valid("profiles"."social_links"));
--> statement-breakpoint
-- app.profile_links: os links do perfil `p_profile_id` vistos pela pessoa
-- logada, com a mesma visibilidade da bio (`app.profile_card`): o próprio
-- dono sempre; os outros só se não há bloqueio em nenhum sentido e o perfil
-- é público ou quem olha segue com vínculo aceito. Caso contrário (ou sem
-- login, ou perfil inexistente) devolve a lista vazia, sem dizer o motivo.
create function app.profile_links(p_profile_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select p.social_links
      from public.profiles p
      where p.id = p_profile_id
        and app.current_user_id() is not null
        and (
          p.id = app.current_user_id()
          or (
            not exists (
              select 1 from public.blocks b
              where (b.blocker_id = app.current_user_id() and b.blocked_id = p.id)
                 or (b.blocker_id = p.id and b.blocked_id = app.current_user_id())
            )
            and (
              not p.is_private
              or exists (
                select 1 from public.follows f
                where f.follower_id = app.current_user_id()
                  and f.followee_id = p.id
                  and f.status = 'accepted'
              )
            )
          )
        )
    ),
    '[]'::jsonb
  )
$$;
--> statement-breakpoint
revoke all on function app.profile_links(uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.profile_links(uuid) to authenticated;
