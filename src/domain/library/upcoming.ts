import {
  listUpcomingInputSchema,
  type UpcomingCursor,
} from "@/contracts/library";
import { CATALOG_COUNTRY, CATALOG_LOCALE } from "../catalog/types";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type { LibraryDeps } from "./mark-watched";
import type { UpcomingItem } from "./ports";
import { todayIn } from "./watch-date";

export type UpcomingPage = {
  items: UpcomingItem[];
  // Cursor da próxima página; nulo na última.
  nextCursor: UpcomingCursor | null;
};

// Lançamentos futuros da biblioteca (#739): próximos episódios das séries em
// Assistindo e Quero ver e filmes em Quero ver ainda não lançados. "Hoje" é no
// fuso do catálogo, como em Seguintes.
export async function listUpcoming(
  deps: LibraryDeps,
  user: AuthenticatedUser,
  input: unknown = {},
): Promise<Result<UpcomingPage, "INVALID_INPUT">> {
  const parsed = listUpcomingInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pedido inválido.");
  const { limit, after } = parsed.data;
  // Pede um a mais para saber se há próxima página.
  const rows = await deps.library.listUpcoming(
    user.id,
    CATALOG_LOCALE,
    todayIn(CATALOG_COUNTRY, deps.now()),
    { limit: limit + 1, after },
  );
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return ok({
    items,
    nextCursor:
      rows.length > limit && last
        ? { date: last.date, titleId: last.titleId }
        : null,
  });
}

export type UpcomingGroup = "today" | "tomorrow" | "week" | "later";

// Grupo da data na lista "Em breve": hoje, amanhã, de 2 a 6 dias à frente
// ("Esta semana") ou de 7 em diante. As duas datas são AAAA-MM-DD.
export function upcomingGroup(date: string, today: string): UpcomingGroup {
  const days = (Date.parse(date) - Date.parse(today)) / 86_400_000;
  if (days <= 0) return "today";
  if (days === 1) return "tomorrow";
  return days < 7 ? "week" : "later";
}
