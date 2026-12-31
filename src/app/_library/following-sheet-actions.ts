"use server";

import { z } from "zod";
import { getCurrentUser } from "../_auth/session";
import { CATALOG_COUNTRY } from "@/domain/catalog/types";
import { watchedInRound } from "@/domain/library/rounds";
import { todayIn } from "@/domain/library/watch-date";
import { watchDateLabel } from "@/lib/watch-date-label";
import { getTitle } from "../_catalog/gateway";
import { commentsFor, getMyComments } from "../_comments/state";
import { getUserRatings } from "../_ratings/state";
import { loadEpisode } from "../_episode/queries";
import { getLibraryState } from "./state";

const inputSchema = z.union([
  z.object({ episodeId: z.uuid() }),
  z.object({ titleId: z.uuid() }),
]);

export type FollowingSheetDetails = {
  name: string | null;
  overview: string | null;
  // Imagem do topo (caminho do TMDB): o frame do episódio ou o fundo do
  // filme; nulo sem imagem.
  stillPath: string | null;
  // Estado do usuário no item, o mesmo da tela do episódio: o registro de
  // quando viu (nulo = não visto), a nota e o que o `WatchControl` precisa.
  watched: {
    eventId: string;
    dateLabel: string;
    records: { eventId: string; dateLabel: string }[];
  } | null;
  rating: number | null;
  // O comentário mais recente da pessoa neste alvo, para "Ver seu comentário".
  myCommentId: string | null;
  today: string;
  releaseDate: string | null;
};

// Nome e sinopse do episódio ou filme, lidos só quando a folha abre (a lista
// dos Seguintes não os carrega). `null` sem login, com entrada inválida ou se
// não der para ler.
export async function loadFollowingSheetDetails(
  input: unknown,
): Promise<FollowingSheetDetails | null> {
  const parsed = inputSchema.safeParse(input);
  const user = await getCurrentUser();
  if (!parsed.success || !user) return null;
  const today = todayIn(CATALOG_COUNTRY, new Date());
  // Estado do usuário no título: `watched` e `rating` do episódio ou filme.
  // Sem conseguir ler o estado (erro passageiro) devolve `null`: a folha mantém
  // o que já mostrava em vez de fingir que o item não foi visto.
  const userState = async (titleId: string, episodeId: string | null) => {
    const library = await getLibraryState(titleId);
    const ratings = await getUserRatings(titleId);
    if (library.kind !== "ok" || !ratings) return null;
    const comments = await getMyComments(titleId);
    const mine =
      comments.kind === "ok"
        ? commentsFor(comments.comments, {
            episodeId: episodeId ?? undefined,
          })
        : [];
    const item = watchedInRound(library.state).find(
      (w) => w.episodeId === episodeId,
    );
    return {
      watched: item
        ? {
            eventId: item.eventId,
            dateLabel: watchDateLabel(item.watchedAt, item.precision),
            records: item.records.map((r) => ({
              eventId: r.eventId,
              dateLabel: watchDateLabel(r.watchedAt, r.precision),
            })),
          }
        : null,
      rating:
        ratings?.find((r) => r.episodeId === episodeId)?.halfStars ?? null,
      myCommentId:
        [...mine].sort((a, b) => +b.createdAt - +a.createdAt)[0]?.id ?? null,
    };
  };
  if ("episodeId" in parsed.data) {
    const result = await loadEpisode(user, parsed.data.episodeId);
    if (result.status !== "ok") return null;
    const state = await userState(result.view.title.id, parsed.data.episodeId);
    if (!state) return null;
    return {
      name: result.view.name,
      overview: result.view.overview,
      stillPath: result.view.stillPath,
      ...state,
      today,
      releaseDate: result.view.airDate,
    };
  }
  const title = await getTitle(parsed.data.titleId);
  if (!title.ok) return null;
  const state = await userState(parsed.data.titleId, null);
  if (!state) return null;
  return {
    name: title.value.title,
    overview: title.value.overview,
    stillPath: title.value.backdropPath,
    ...state,
    today,
    releaseDate: title.value.releaseDate,
  };
}
