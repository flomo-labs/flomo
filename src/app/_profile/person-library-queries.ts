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
import { firstStatus, type LibraryCount } from "../_library/library-view";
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

// Um lote da tela, na forma da própria Biblioteca, com as contagens; `null`
// quando falha. Perfil que sumiu e acesso fechado são a mesma resposta.
export async function readPersonLibraryContent(
  user: CurrentUser,
  handle: string,
  request: LibraryRequest,
): Promise<LibraryContent<PersonLibraryItem> | null> {
  let counts: LibraryCount[] = [];
  if (!request.cursor) {
    const overview = await read(user, (deps) =>
      getPersonLibraryOverview(deps, user, { handle }, 1),
    );
    if (!overview) return null;
    if (!overview.ok) {
      return overview.error.code === "PROFILE_NOT_FOUND"
        ? { kind: "closed" }
        : null;
    }
    if (!overview.value.visible) return { kind: "closed" };
    counts = overview.value.groups.map(({ mediaType, status, total }) => ({
      mediaType,
      status,
      total,
    }));
  }
  const status =
    request.status ??
    (request.defaultStatus
      ? firstStatus(counts, request.mediaType ?? "all")
      : undefined);
  const result = await loadPersonLibrary(user, {
    handle,
    mediaType: request.mediaType,
    status,
    query: request.query,
    cursor: request.cursor,
  });
  if (!result) return null;
  if (!result.ok) {
    return result.error.code === "PROFILE_NOT_FOUND"
      ? { kind: "closed" }
      : null;
  }
  if (!result.value.visible) return { kind: "closed" };
  const { items, nextCursor } = result.value;
  return { kind: "page", items, nextCursor, counts, status };
}
