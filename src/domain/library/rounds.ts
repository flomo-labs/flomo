import { titleLibraryStateInputSchema } from "@/contracts/library";
import { CATALOG_COUNTRY } from "../catalog/types";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import {
  type LibraryDeps,
  type MarkWatchedErrorCode,
  syncSeriesStatus,
} from "./mark-watched";
import type { TitleLibraryState, WatchedItem } from "./ports";
import { todayIn } from "./watch-date";

// Rodadas de reassistir uma série (#91). Regras em docs/regras-de-negocio.md,
// seção Biblioteca.

// Rodada atual de um título; 1 sem rodada.
export function currentRound({ rounds }: Pick<TitleLibraryState, "rounds">) {
  return rounds.at(-1)?.number ?? 1;
}

// Itens vistos numa rodada (por padrão, a atual): o registro do item passa a
// ser o mais recente dela. `records` segue com todos, o histórico inteiro.
export function watchedInRound(
  state: Pick<TitleLibraryState, "rounds" | "watched">,
  round = currentRound(state),
): WatchedItem[] {
  if (state.rounds.length === 0) return state.watched;
  return state.watched.flatMap((item) => {
    const record = item.records.find((r) => r.round === round);
    return record ? [{ ...item, ...record }] : [];
  });
}

// "Assistir de novo": só com todos os episódios lançados vistos, na primeira
// vez ou na rodada atual. A série volta a "Assistindo" e aos Seguintes.
export async function startSeriesRound(
  deps: LibraryDeps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<
  Result<
    // Como o título estava antes, para o "Desfazer" devolver.
    { number: number; previous: Pick<TitleLibraryState, "status" | "hidden"> },
    MarkWatchedErrorCode
  >
> {
  const parsed = titleLibraryStateInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Título inválido.");
  const { titleId } = parsed.data;

  const mediaType = await deps.library.findTitleMediaType(titleId);
  if (!mediaType) return fail("TITLE_NOT_FOUND", "Título não encontrado.");
  if (mediaType !== "tv") {
    return fail("NOT_A_SERIES", "Só séries têm rodadas.");
  }
  const progress = await deps.library.getSeriesProgress(
    user.id,
    titleId,
    todayIn(CATALOG_COUNTRY, deps.now()),
  );
  if (progress.released === 0 || progress.watched < progress.released) {
    return fail(
      "ROUND_NOT_AVAILABLE",
      "Assista a todos os episódios lançados antes de começar de novo.",
    );
  }
  const { status, hidden, rounds } = await deps.library.getTitleState(
    user.id,
    titleId,
  );
  const number = currentRound({ rounds }) + 1;
  // Primeiro o status, porque trava a linha do título.
  await deps.library.setTitleStatus(user.id, titleId, "watching");
  await deps.library.insertRound(user.id, titleId, number);
  await deps.library.setTitleHidden(user.id, titleId, false);
  return ok({ number, previous: { status, hidden } });
}

// Desfaz a rodada atual enquanto nada foi marcado nela.
export async function cancelSeriesRound(
  deps: LibraryDeps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<{ removed: boolean }, MarkWatchedErrorCode>> {
  const parsed = titleLibraryStateInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Título inválido.");
  const { titleId } = parsed.data;

  const current = await deps.library.findCurrentRound(user.id, titleId);
  if (!current) return ok({ removed: false });
  if (await deps.library.hasRoundRecords(user.id, titleId)) {
    return fail(
      "ROUND_HAS_RECORDS",
      "Há episódios marcados nesta rodada. Desmarque antes de desfazer.",
    );
  }
  await deps.library.deleteRound(user.id, titleId, current.number);
  await syncSeriesStatus(deps, user.id, titleId, false);
  return ok({ removed: true });
}
