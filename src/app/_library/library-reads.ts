import type { CurrentUser } from "@/app/_auth/session";
import {
  getLibraryOverview,
  listLibraryPage,
} from "@/domain/library/browse-library";
import { withUser } from "@/infra/db/client";
import { createLibraryBrowseRepository } from "@/infra/db/library-browse-repository";
import type { LibraryContent, LibraryRequest } from "./library-content";

// Uma leitura da própria Biblioteca (visão geral ou um lote); `null` quando
// falha ou o pedido é inválido. A validação é a dos casos de uso.
export async function readLibraryContent(
  user: CurrentUser,
  request: LibraryRequest,
): Promise<LibraryContent | null> {
  try {
    return await withUser(user.claims, async (tx) => {
      const deps = {
        libraryBrowse: createLibraryBrowseRepository(tx),
        now: () => new Date(),
      };
      const owner = { id: user.id };
      if (request.overview) {
        const result = await getLibraryOverview(deps, owner, {
          mediaType: request.mediaType,
        });
        return result.ok
          ? { kind: "overview" as const, groups: result.value }
          : null;
      }
      const result = await listLibraryPage(deps, owner, {
        mediaType: request.mediaType,
        status: request.status,
        query: request.query,
        hidden: request.hidden,
        cursor: request.cursor,
      });
      return result.ok ? { kind: "page" as const, ...result.value } : null;
    });
  } catch (error) {
    console.error("Falha ao listar a biblioteca:", error);
    return null;
  }
}
