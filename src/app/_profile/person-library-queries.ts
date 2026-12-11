import "server-only";
import type { ListPersonLibraryInput } from "@/contracts/library";
import { listPersonLibrary } from "@/domain/library/person-library";
import { withUser } from "@/infra/db/client";
import { createPersonLibraryRepository } from "@/infra/db/person-library-repository";
import { createProfileRepository } from "@/infra/db/profile-repository";
import type { CurrentUser } from "../_auth/session";

// Biblioteca de outra pessoa (#119, #761), com as regras de visibilidade do
// banco. `null` quando a leitura falha (a tela mostra o aviso de indisponível).
export async function loadPersonLibrary(
  user: CurrentUser,
  input: Partial<ListPersonLibraryInput> & { handle: string },
) {
  try {
    return await withUser(user.claims, (tx) =>
      listPersonLibrary(
        {
          profiles: createProfileRepository(tx),
          personLibrary: createPersonLibraryRepository(tx),
        },
        user,
        input,
      ),
    );
  } catch (error) {
    console.error("Falha ao ler a biblioteca de outra pessoa:", error);
    return null;
  }
}
