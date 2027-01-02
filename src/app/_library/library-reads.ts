import type { CurrentUser } from "@/app/_auth/session";
import {
  getLibraryOverview,
  listLibraryPage,
} from "@/domain/library/browse-library";
import { withUser } from "@/infra/db/client";
import { createLibraryBrowseRepository } from "@/infra/db/library-browse-repository";
import type { LibraryContent, LibraryRequest } from "./library-content";
import { firstStatus, type LibraryCount } from "./library-view";

// Um lote da própria Biblioteca, com as contagens; `null` quando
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
      // Os lotes seguintes (com cursor) não contam de novo. As contagens são
      // dos dois tipos, para trocar de aba sem esperar.
      let counts: LibraryCount[] = [];
      if (!request.cursor) {
        const overview = await getLibraryOverview(deps, owner, {}, 1);
        if (!overview.ok) return null;
        counts = overview.value.map(({ mediaType, status, total }) => ({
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
      const result = await listLibraryPage(deps, owner, {
        mediaType: request.mediaType,
        status,
        query: request.query,
        hidden: request.hidden,
        cursor: request.cursor,
      });
      return result.ok
        ? { kind: "page" as const, ...result.value, counts, status }
        : null;
    });
  } catch (error) {
    console.error("Falha ao listar a biblioteca:", error);
    return null;
  }
}
