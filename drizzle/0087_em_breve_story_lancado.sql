-- /em-breve: a ideia da equipe "Compartilhar o que você assistiu" foi entregue
-- pelo "Compartilhar story" (#680). Só dados. Não há tela de moderação de ideias,
-- então a mudança de status vem por migration.
update public.feature_ideas
set status = 'shipped', shipped_at = now(), status_changed_at = now()
where origin = 'team'
  and title_key = 'compartilhar o que você assistiu'
  and status <> 'shipped';
