import type { CommentListCursor, ModerationStatus } from "@/contracts/comment";
import type { LibraryRepository } from "../library/ports";

// Porta dos comentários, implementada em infra/ (ADR-001). Dentro do
// `withUser`, o RLS limita o que se grava aos comentários do próprio usuário
// e o que se lê aos que a política de leitura permite (migration 0032).

export type CommentRecord = {
  id: string;
  titleId: string;
  // No máximo um dos dois; nenhum é comentário do título.
  seasonId: string | null;
  episodeId: string | null;
  body: string;
  containsSpoilers: boolean;
  moderationStatus: ModerationStatus;
  createdAt: Date;
  // Última edição do autor; a moderação não conta.
  updatedAt: Date;
};

// Curtidas de um comentário que a pessoa pode ler (#396): quantas pessoas
// curtiram (total, de todas) e se ela mesma curtiu.
export type CommentLikes = { likeCount: number; likedByMe: boolean };

// Alvo de um comentário abaixo do título.
export type CommentScope = { seasonId: string } | { episodeId: string };

// Quem escreveu. Quem já pode ler o comentário vê o autor, inclusive de perfil
// privado seguido com follow aceito. `null` em `PublicComment.author` só como
// rede de segurança (autor sem perfil legível): sem nome nem foto.
export type CommentAuthor = {
  id: string;
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
};

// Comentário de outra pessoa, já publicado. `cursorAt` é a data de criação com
// microssegundos, para o cursor da próxima página.
export type PublicComment = Omit<CommentRecord, "moderationStatus"> &
  CommentLikes & {
    author: CommentAuthor | null;
    cursorAt: string;
  };

// Comentários que o usuário vê num alvo (os dele publicados e os de outras
// pessoas); os dois ids nulos são o título.
export type CommentCount = {
  seasonId: string | null;
  episodeId: string | null;
  count: number;
};

export interface CommentRepository {
  // Contagem por alvo do título, com o mesmo filtro de `listOthers`.
  countByTarget(viewerId: string, titleId: string): Promise<CommentCount[]>;
  // "rate_limited" quando a pessoa passou do limite de publicações (#820).
  insert(
    userId: string,
    titleId: string,
    scope: CommentScope | null,
    body: string,
    containsSpoilers: boolean,
  ): Promise<CommentRecord | "rate_limited">;
  // `undefined` se o comentário não existe ou não é do usuário.
  update(
    userId: string,
    commentId: string,
    body: string,
    containsSpoilers: boolean,
  ): Promise<CommentRecord | undefined>;
  delete(userId: string, commentId: string): Promise<void>;
  // Comentários do usuário no título (de qualquer alvo), do mais recente para
  // o mais antigo.
  listMine(
    userId: string,
    titleId: string,
  ): Promise<(CommentRecord & CommentLikes)[]>;
  // Título da temporada ou do episódio; `undefined` se não existe.
  findScopeTitleId(scope: CommentScope): Promise<string | undefined>;
  // Comentários publicados de outras pessoas (nunca os do `viewerId`) que o
  // usuário pode ler, do mais recente para o mais antigo. `scope` nulo traz só
  // os do próprio título. Devolve até `limit` itens a partir do cursor.
  listOthers(
    viewerId: string,
    titleId: string,
    scope: CommentScope | null,
    limit: number,
    after: CommentListCursor | null,
  ): Promise<PublicComment[]>;
  // Um comentário publicado que o usuário pode ler (dele ou de outra pessoa),
  // com o mesmo filtro de `listOthers`. `undefined` se não existe ou não é
  // visível para ele.
  findVisible(
    viewerId: string,
    commentId: string,
  ): Promise<PublicComment | undefined>;
  // Curte; curtir de novo o que já curtiu não muda nada. `undefined` se o
  // usuário não pode curtir (comentário inexistente, não publicado, de autor
  // que ele não vê, ou com bloqueio dele sobre o autor).
  like(userId: string, commentId: string): Promise<CommentLikes | undefined>;
  // Tira a curtida do próprio usuário (sem erro se não havia). Devolve o estado
  // atual; `undefined` se o comentário já não é legível para ele (a curtida
  // própria é removida mesmo assim).
  unlike(userId: string, commentId: string): Promise<CommentLikes | undefined>;
}

export type CommentDeps = {
  comments: CommentRepository;
  library: Pick<LibraryRepository, "findTitleMediaType">;
};
