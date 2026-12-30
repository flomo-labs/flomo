import "server-only";
import { cache } from "react";
import {
  countTitleComments,
  findComment,
  listMyComments,
  listTitleComments,
} from "@/domain/comment/comments";
import type {
  CommentCount,
  CommentLikes,
  CommentRecord,
  PublicComment,
} from "@/domain/comment/ports";
import { COMMENT_PAGE_SIZE } from "@/components/comments/constants";
import { withUser } from "@/infra/db/client";
import { createCommentRepository } from "@/infra/db/comment-repository";
import { createLibraryRepository } from "@/infra/db/library-repository";
import { getCurrentUser } from "../_auth/session";

export type MyCommentsView =
  | { kind: "anonymous" }
  | { kind: "unavailable" }
  | { kind: "ok"; comments: (CommentRecord & CommentLikes)[] };

// Comentários do usuário no título, lidos uma vez por requisição.
export const getMyComments = cache(
  async (titleId: string): Promise<MyCommentsView> => {
    const user = await getCurrentUser();
    if (!user) return { kind: "anonymous" };
    try {
      const result = await withUser(user.claims, (tx) =>
        listMyComments(
          { comments: createCommentRepository(tx) },
          { id: user.id },
          { titleId },
        ),
      );
      return result.ok
        ? { kind: "ok", comments: result.value }
        : { kind: "unavailable" };
    } catch (error) {
      console.error("Falha ao ler os comentários:", error);
      return { kind: "unavailable" };
    }
  },
);

export type CommentOverview =
  | { kind: "anonymous" }
  | { kind: "unavailable" }
  | {
      kind: "ok";
      counts: CommentCount[];
      // Os mais recentes do próprio título (nunca de temporada), sem spoiler.
      preview: PublicComment[];
    };

// Contagem por alvo e a prévia, lidas uma vez por requisição (cartão, botão de
// cada temporada, lista de episódios e painel).
export const getCommentOverview = cache(
  async (titleId: string): Promise<CommentOverview> => {
    const user = await getCurrentUser();
    if (!user) return { kind: "anonymous" };
    try {
      return await withUser(user.claims, async (tx) => {
        const deps = {
          comments: createCommentRepository(tx),
          library: createLibraryRepository(tx),
        };
        const counts = await countTitleComments(
          deps,
          { id: user.id },
          { titleId },
        );
        const page = await listTitleComments(
          deps,
          { id: user.id },
          { titleId, limit: COMMENT_PAGE_SIZE },
        );
        if (!counts.ok || !page.ok) return { kind: "unavailable" };
        return {
          kind: "ok",
          counts: counts.value,
          preview: page.value.items
            .filter((c) => !c.containsSpoilers)
            .slice(0, 2),
        };
      });
    } catch (error) {
      console.error("Falha ao ler o resumo dos comentários:", error);
      return { kind: "unavailable" };
    }
  },
);

// Comentários do próprio usuário num alvo: o título (sem temporada nem
// episódio), uma temporada ou um episódio. `listMyComments` traz os de todos
// os alvos do título.
export function commentsFor<T extends CommentRecord>(
  all: T[],
  scope: { seasonId?: string; episodeId?: string },
): T[] {
  return all.filter((c) =>
    scope.episodeId
      ? c.episodeId === scope.episodeId
      : scope.seasonId
        ? c.seasonId === scope.seasonId
        : c.seasonId === null && c.episodeId === null,
  );
}

// O comentário apontado por `?comentario=` (link da atividade dos amigos).
// `null` sem login, com id inválido ou quando ele já não é visível.
export async function getFocusedComment(
  commentId: string,
): Promise<PublicComment | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  try {
    const result = await withUser(user.claims, (tx) =>
      findComment(
        { comments: createCommentRepository(tx) },
        { id: user.id },
        { commentId },
      ),
    );
    return result.ok ? result.value : null;
  } catch (error) {
    console.error("Falha ao ler o comentário:", error);
    return null;
  }
}
