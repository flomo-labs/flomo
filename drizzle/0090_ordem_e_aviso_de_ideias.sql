-- Gestão de ideias pela moderação (#933): tabela da ordem manual, fila de
-- leitura, reordenação e o aviso a quem sugeriu. Só acrescenta e troca o corpo
-- de `app.ideas_list` (mesma assinatura e mesmas colunas). Compatível com o
-- código em produção: sem ordem definida a lista sai como hoje, e um tipo de
-- notificação que ele não conhece não é mostrado.
CREATE TABLE "idea_positions" (
	"idea_id" uuid PRIMARY KEY NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "idea_positions_positive" CHECK ("idea_positions"."position" > 0)
);
--> statement-breakpoint
ALTER TABLE "idea_positions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "idea_positions" ADD CONSTRAINT "idea_positions_idea_id_feature_ideas_id_fk" FOREIGN KEY ("idea_id") REFERENCES "public"."feature_ideas"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- Tudo abaixo foi escrito à mão. Privilégios (#98): a ordem manual só é
-- alcançada pelas funções `security definer`.
revoke all on table public.idea_positions from authenticated, anon;
--> statement-breakpoint
-- app.ideas_list: igual à da 0082, com a ordem manual antes do progresso e dos
-- votos. As `in_development` continuam primeiro. Em `recent`, a ordem manual só
-- vale dentro das `in_development`.
create or replace function app.ideas_list(
  p_sort text default 'top',
  p_filter text default 'all',
  p_query text default null,
  p_limit integer default 21,
  p_offset integer default 0
)
returns table (
  id uuid,
  title text,
  description text,
  status text,
  origin text,
  progress integer,
  vote_count integer,
  author_handle text,
  created_at timestamptz,
  status_changed_at timestamptz,
  shipped_at timestamptz,
  voted boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := lower(nullif(btrim(coalesce(p_query, '')), ''));
begin
  if p_sort not in ('top', 'recent') or p_filter not in ('all', 'planned', 'shipped')
     or p_limit is null or p_limit not between 1 and 51
     or p_offset is null or p_offset < 0
     or (v_q is not null and char_length(v_q) > 80) then
    raise exception 'invalid idea list request' using errcode = '22023';
  end if;
  return query
  select i.id, i.title, i.description, i.status, i.origin, i.progress,
         i.vote_count, p.handle, i.created_at, i.status_changed_at, i.shipped_at,
         exists (
           select 1 from public.feature_idea_votes v
           where v.idea_id = i.id and v.user_id = app.current_user_id()
         )
  from public.feature_ideas i
  left join public.profiles p on p.id = i.author_id
  left join public.idea_positions o on o.idea_id = i.id
  where i.status in ('open', 'exploring', 'planned', 'in_development', 'shipped')
    and (p_filter = 'all' or i.status = p_filter)
    and (
      v_q is null
      or strpos(lower(i.title), v_q) > 0
      or strpos(lower(coalesce(i.description, '')), v_q) > 0
    )
  order by
    (i.status = 'in_development') desc,
    case when p_sort = 'top' or i.status = 'in_development' then o.position end asc nulls last,
    case when i.status = 'in_development' then i.progress end desc nulls last,
    case when p_sort = 'top' or i.status = 'in_development' then i.vote_count end desc nulls last,
    case when p_sort = 'recent' then i.created_at end desc nulls last,
    i.created_at asc,
    i.id
  limit p_limit offset p_offset;
end;
$$;
--> statement-breakpoint
-- app.ideas_queue: leitura da moderação (permissão `ideas`, senão 42501).
-- `p_status`: um status ou 'published' (os cinco publicados, na ordem da página).
-- Em análise vem da mais antiga para a mais nova; recusadas e fundidas, da
-- mudança mais recente para a mais antiga; publicadas, como na página.
create function app.ideas_queue(
  p_status text,
  p_limit integer default 51,
  p_offset integer default 0
)
returns table (
  id uuid,
  title text,
  description text,
  status text,
  origin text,
  progress integer,
  vote_count integer,
  author_handle text,
  created_at timestamptz,
  status_changed_at timestamptz,
  shipped_at timestamptz,
  decline_reason text,
  merged_into_id uuid,
  merged_into_title text,
  manual_position integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.has_permission('ideas') then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if p_status is null
     or p_status not in ('published', 'pending_review', 'open', 'exploring', 'planned', 'in_development', 'shipped', 'declined', 'merged')
     or p_limit is null or p_limit not between 1 and 101
     or p_offset is null or p_offset < 0 then
    raise exception 'invalid idea queue request' using errcode = '22023';
  end if;
  return query
  select i.id, i.title, i.description, i.status, i.origin, i.progress,
         i.vote_count, p.handle, i.created_at, i.status_changed_at, i.shipped_at,
         i.decline_reason, t.id, t.title, o.position
  from public.feature_ideas i
  left join public.profiles p on p.id = i.author_id
  left join public.feature_ideas t on t.id = i.merged_into_id
  left join public.idea_positions o on o.idea_id = i.id
  where case
    when p_status = 'published'
      then i.status in ('open', 'exploring', 'planned', 'in_development', 'shipped')
    else i.status = p_status
  end
  order by
    case when p_status in ('declined', 'merged') then i.status_changed_at end desc nulls last,
    case when p_status <> 'pending_review' then (i.status = 'in_development') end desc nulls last,
    o.position asc nulls last,
    case when i.status = 'in_development' then i.progress end desc nulls last,
    case when p_status not in ('pending_review', 'declined', 'merged') then i.vote_count end desc nulls last,
    i.created_at asc,
    i.id
  limit p_limit offset p_offset;
end;
$$;
--> statement-breakpoint
revoke execute on function app.ideas_queue(text, integer, integer) from public, anon;
--> statement-breakpoint
grant execute on function app.ideas_queue(text, integer, integer) to authenticated;
--> statement-breakpoint
-- app.idea_reorder: troca a ordem manual inteira pela lista dada (a primeira é a
-- posição 1). Quem fica de fora perde a posição; lista vazia limpa tudo. Só
-- entram ideias publicadas e ainda não lançadas, sem repetir, até 200 (22023 na
-- lista malformada). Falso se alguma não existe ou não pode entrar, sem mudar
-- nada. Permissão `ideas` (42501).
create function app.idea_reorder(p_ids uuid[])
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer := cardinality(p_ids);
  v_found integer;
begin
  if not app.has_permission('ideas') then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if p_ids is null or v_total > 200
     or (select count(distinct x) from unnest(p_ids) x) <> v_total then
    raise exception 'invalid idea order' using errcode = '22023';
  end if;
  -- Uma reordenação por vez: cada uma substitui a lista toda.
  perform pg_advisory_xact_lock(hashtextextended('idea_reorder', 933));
  -- A trava nas ideias impede que uma delas saia do ar no meio da troca.
  perform 1 from public.feature_ideas i
    where i.id = any (p_ids) order by i.id for update;
  select count(*) into v_found from public.feature_ideas i
    where i.id = any (p_ids)
      and i.status in ('open', 'exploring', 'planned', 'in_development');
  if v_found <> v_total then
    return false;
  end if;
  delete from public.idea_positions;
  insert into public.idea_positions (idea_id, position)
    select x.id, x.n::integer from unnest(p_ids) with ordinality x(id, n);
  return true;
end;
$$;
--> statement-breakpoint
revoke execute on function app.idea_reorder(uuid[]) from public, anon;
--> statement-breakpoint
grant execute on function app.idea_reorder(uuid[]) to authenticated;
--> statement-breakpoint
-- Mudança de status (por `app.idea_review`, `app.idea_merge` ou SQL direto): a
-- ideia lançada, recusada ou fundida sai da ordem manual, e quem sugeriu é
-- avisado. O aviso não guarda quem moderou; o status novo vai em `target_type`
-- (`idea_<status>`), para o texto não mudar depois. O aviso ainda não lido da
-- mesma ideia é trocado pelo novo. Ninguém é avisado da própria ação.
create function app.idea_status_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status not in ('open', 'exploring', 'planned', 'in_development') then
    delete from public.idea_positions o where o.idea_id = new.id;
  end if;
  if new.author_id is null or new.status = 'pending_review'
     or new.author_id is not distinct from app.current_user_id() then
    return new;
  end if;
  delete from public.notifications n
    where n.user_id = new.author_id and n.type = 'idea_status'
      and n.target_id = new.id and n.read_at is null;
  perform app.notification_create(
    new.author_id, 'idea_status', null, 'idea_' || new.status, new.id, null);
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function app.idea_status_changed() from public, anon, authenticated;
--> statement-breakpoint
create trigger feature_ideas_status_changed
after update of status on public.feature_ideas
for each row when (old.status is distinct from new.status)
execute function app.idea_status_changed();
