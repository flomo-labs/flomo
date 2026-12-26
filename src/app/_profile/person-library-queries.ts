import "server-only";
import type { ListPersonLibraryInput } from "@/contracts/library";
import {
  getPersonLibraryOverview,
  listPersonLibrary,
  type PersonLibraryDeps,
  type PersonLibraryItem,
} from "@/domain/library/person-library";
import type {
  LibraryContent,
  LibraryRequest,
} from "../_library/library-content";
import { withUser } from "@/infra/db/client";
import { createPersonLibraryRepository } from "@/infra/db/person-library-repository";
import { createProfileRepository } from "@/infra/db/profile-repository";
import type { CurrentUser } from "../_auth/session";

// Biblioteca de outra pessoa (#119, #761), com as regras de visibilidade do
// banco. `null` quando a leitura falha (a tela mostra o aviso de indisponível).
type Input = Partial<ListPersonLibraryInput> & { handle: string };

async function read<T>(
  user: CurrentUser,
  useCase: (deps: PersonLibraryDeps) => Promise<T>,
): Promise<T | null> {
  try {
    return await withUser(user.claims, (tx) =>
      useCase({
        profiles: createProfileRepository(tx),
        personLibrary: createPersonLibraryRepository(tx),
      }),
    );
  } catch (error) {
    console.error("Falha ao ler a biblioteca de outra pessoa:", error);
    return null;
  }
}

// Uma página (prévia do perfil).
export function loadPersonLibrary(user: CurrentUser, input: Input) {
  return read(user, (deps) => listPersonLibrary(deps, user, input));
}

// Uma leitura da tela (visão geral ou um lote), na forma da própria Biblioteca;
// `null` quando falha. Perfil que sumiu e acesso fechado são a mesma resposta.
export async function readPersonLibraryContent(
  user: CurrentUser,
  handle: string,
  request: LibraryRequest,
): Promise<LibraryContent<PersonLibraryItem> | null> {
  const input = {
    handle,
    mediaType: request.mediaType,
    status: request.status,
    query: request.query,
    cursor: request.cursor,
  };
  if (request.overview) {
    const result = await read(user, (deps) =>
      getPersonLibraryOverview(deps, user, input),
    );
    if (!result) return null;
    if (!result.ok) {
      return result.error.code === "PROFILE_NOT_FOUND"
        ? { kind: "closed" }
        : null;
    }
    return result.value.visible
      ? { kind: "overview", groups: result.value.groups }
      : { kind: "closed" };
  }
  const result = await loadPersonLibrary(user, input);
  if (!result) return null;
  if (!result.ok) {
    return result.error.code === "PROFILE_NOT_FOUND"
      ? { kind: "closed" }
      : null;
  }
  if (!result.value.visible) return { kind: "closed" };
  const { items, nextCursor } = result.value;
  return { kind: "page", items, nextCursor };
}
