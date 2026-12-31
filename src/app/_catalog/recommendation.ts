import "server-only";
import type { MediaType } from "@/domain/catalog/types";
import type { AuthenticatedUser } from "@/domain/user";
import {
  alsoWatchedFromHistory,
  recommendFromHistory,
  type RecommendDeps,
} from "@/domain/library/recommend-from-history";
import { withUser } from "@/infra/db/client";
import { createLibraryRepository } from "@/infra/db/library-repository";
import { getCurrentUser } from "../_auth/session";
import { catalogDeps } from "./gateway";
import { getAlsoWatched } from "./popular-titles";

// "Porque você assistiu X" (#1200) e "Quem viu X também viu" (#1203): só para
// quem entrou. Com erro, a lista some.
async function forUser<T>(
  run: (deps: RecommendDeps, user: AuthenticatedUser) => Promise<T>,
): Promise<T | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const deps: RecommendDeps = {
    catalog: catalogDeps(),
    inLibrary: (work) =>
      withUser(user.claims, (tx) =>
        work({ library: createLibraryRepository(tx) }),
      ),
  };
  try {
    return await run(deps, { id: user.id });
  } catch (error) {
    console.error("Falha ao montar as recomendações:", error);
    return null;
  }
}

export function getRecommendation(mediaType?: MediaType) {
  return forUser((deps, user) => recommendFromHistory(deps, user, mediaType));
}

export function getAlsoWatchedForMe(mediaType?: MediaType) {
  return forUser((deps, user) =>
    alsoWatchedFromHistory(
      { ...deps, alsoWatched: getAlsoWatched },
      user,
      mediaType,
    ),
  );
}
