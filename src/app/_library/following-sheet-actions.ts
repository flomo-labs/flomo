"use server";

import { z } from "zod";
import { getCurrentUser } from "../_auth/session";
import { getTitle } from "../_catalog/gateway";
import { loadEpisode } from "../_episode/queries";

const inputSchema = z.union([
  z.object({ episodeId: z.uuid() }),
  z.object({ titleId: z.uuid() }),
]);

export type FollowingSheetDetails = {
  name: string | null;
  overview: string | null;
  // Frame do episódio (caminho do TMDB); nulo em filme ou sem imagem.
  stillPath: string | null;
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
  if ("episodeId" in parsed.data) {
    const result = await loadEpisode(user, parsed.data.episodeId);
    return result.status === "ok"
      ? {
          name: result.view.name,
          overview: result.view.overview,
          stillPath: result.view.stillPath,
        }
      : null;
  }
  const title = await getTitle(parsed.data.titleId);
  return title.ok
    ? {
        name: title.value.title,
        overview: title.value.overview,
        stillPath: null,
      }
    : null;
}
