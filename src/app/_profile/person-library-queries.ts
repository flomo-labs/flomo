import "server-only";
import type { ListPersonLibraryInput } from "@/contracts/library";
import {
  listPersonLibrary,
  listWholePersonLibrary,
  type PersonLibraryDeps,
} from "@/domain/library/person-library";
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

// O recorte inteiro (tela da biblioteca).
export function loadWholePersonLibrary(user: CurrentUser, input: Input) {
  return read(user, (deps) => listWholePersonLibrary(deps, user, input));
}
