import "server-only";
import { cache } from "react";
import type { FollowListCursor, FollowStatus } from "@/contracts/follow";
import {
  countFollowRequests,
  getFollowCounts,
  listFollowers,
  listFollowing,
  listFollowRequests,
} from "@/domain/follow/follow";
import { withUser } from "@/infra/db/client";
import { createFollowRepository } from "@/infra/db/follow-repository";
import type { FollowListItem } from "@/components/follow/infinite-person-list";
import type { CurrentUser } from "../_auth/session";

// Leituras para a página do perfil (as escritas ficam em actions.ts).

// Como o usuário logado se relaciona com o perfil: `null` se não segue.
export function loadFollowStatus(
  user: CurrentUser,
  profileId: string,
): Promise<FollowStatus | null> {
  return withUser(user.claims, (tx) =>
    createFollowRepository(tx).statusOf(user.id, profileId),
  );
}

// Se a pessoa do perfil segue o usuário logado (vínculo aceito; pedido
// pendente não conta). O RLS deixa o seguido ler a própria linha.
export async function loadFollowsMe(
  user: CurrentUser,
  profileId: string,
): Promise<boolean> {
  const status = await withUser(user.claims, (tx) =>
    createFollowRepository(tx).statusOf(profileId, user.id),
  );
  return status === "accepted";
}

// Solicitações pendentes feitas ao usuário logado, da mais recente à mais antiga.
export async function loadFollowRequests(user: CurrentUser) {
  const result = await withUser(user.claims, (tx) =>
    listFollowRequests(
      { follows: createFollowRepository(tx) },
      { id: user.id },
    ),
  );
  // Esta leitura não tem erro de negócio (`never`).
  return result.ok ? result.value.requests : [];
}

// Quantas solicitações pendentes o usuário logado tem, para o indicador do
// cabeçalho (#353). Uma contagem por requisição, sem trazer as linhas; se a
// leitura falhar, o cabeçalho segue sem indicador.
export const loadPendingRequestCount = cache(
  async (user: CurrentUser): Promise<number> => {
    try {
      const result = await withUser(user.claims, (tx) =>
        countFollowRequests({ follows: createFollowRepository(tx) }, user),
      );
      return result.ok ? result.value.count : 0;
    } catch {
      return 0;
    }
  },
);

// Contagens de seguidores e de seguindo (só vínculos aceitos), visíveis a
// qualquer usuário logado, inclusive de perfil privado.
export async function loadFollowCounts(user: CurrentUser, profileId: string) {
  const result = await withUser(user.claims, (tx) =>
    getFollowCounts(
      { follows: createFollowRepository(tx) },
      { id: user.id },
      { profileId },
    ),
  );
  return result.ok ? result.value : { followers: 0, following: 0 };
}

export const FOLLOW_LIST_PAGE_SIZE = 30;

export type FollowListKind = "followers" | "following";

// Um trecho da lista (do vínculo mais recente ao mais antigo), depois do
// cursor `after` (`null` = começo), com a relação do usuário logado com cada
// pessoa, para o menu. Busca uma a mais que o trecho para saber se há mais; o
// `nextCursor` é o do último item do trecho (`null` quando acabou), então
// quem entra ou sai da lista durante a rolagem não desloca o trecho seguinte.
// Para quem não pode ver a lista volta vazia (a regra é do banco). A tela
// carrega o primeiro trecho no servidor e os outros conforme a rolagem
// (`loadMorePeople`).
export async function loadFollowList(
  user: CurrentUser,
  profileId: string,
  kind: FollowListKind,
  after: FollowListCursor | null,
): Promise<{
  items: FollowListItem[];
  nextCursor: FollowListCursor | null;
}> {
  return withUser(user.claims, async (tx) => {
    const follows = createFollowRepository(tx);
    const input = {
      profileId,
      limit: FOLLOW_LIST_PAGE_SIZE + 1,
      after,
    };
    const result = await (kind === "followers"
      ? listFollowers({ follows }, { id: user.id }, input)
      : listFollowing({ follows }, { id: user.id }, input));
    const all = result.ok ? result.value.people : [];
    const people = all.slice(0, FOLLOW_LIST_PAGE_SIZE);
    const last = people[people.length - 1];
    const relations = await follows.relationsWith(
      user.id,
      people.map((p) => p.profileId),
    );
    return {
      items: people.map((person) => {
        const relation = relations.find(
          (r) => r.profileId === person.profileId,
        );
        return {
          profileId: person.profileId,
          handle: person.handle,
          displayName: person.displayName,
          avatarUrl: person.avatarUrl,
          following: relation?.following ?? null,
          followsYou: relation?.followsViewer ?? false,
          isSelf: person.profileId === user.id,
        };
      }),
      nextCursor:
        last && all.length > FOLLOW_LIST_PAGE_SIZE
          ? { at: last.cursorAt, id: last.profileId }
          : null,
    };
  });
}
