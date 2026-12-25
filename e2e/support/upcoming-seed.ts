import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { assertLocalEnv } from "./local-only";

// Libera a chave `calendario` só para `userId` e põe na biblioteca dele um
// filme em Quero ver que ainda vai estrear. Devolve o nome do filme. Usa o
// usuário administrativo (`DATABASE_URL_MIGRATIONS`) e só roda no Supabase
// local.
export async function seedUpcomingMovie(userId: string) {
  assertLocalEnv(["DATABASE_URL_MIGRATIONS"]);
  const url = process.env.DATABASE_URL_MIGRATIONS;
  if (!url) {
    throw new Error("Defina DATABASE_URL_MIGRATIONS do Supabase local.");
  }
  const titleId = randomUUID();
  const title = `Estreia do E2E ${titleId.slice(0, 6)}`;

  const sql = postgres(url, { max: 1 });
  try {
    await sql`
      insert into public.early_access_features (key, name, state)
      values ('calendario', 'Calendário de lançamentos', 'early_access')
      on conflict (key) do update set state = 'early_access'`;
    await sql`
      insert into public.early_access_members (user_id, source)
      values (${userId}, 'manual')`;
    await sql`
      insert into public.titles (id, media_type, original_title, release_date)
      values (${titleId}, 'movie', ${title}, current_date + 60)`;
    await sql`
      insert into public.user_titles (user_id, title_id, status)
      values (${userId}, ${titleId}, 'watchlist')`;
  } finally {
    await sql.end();
  }
  return title;
}
