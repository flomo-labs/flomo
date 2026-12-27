import { DISCOVER_MAX_PAGE } from "@/contracts/catalog";
import {
  discoverCatalog,
  type DiscoverCatalogErrorCode,
} from "../catalog/discover-catalog";
import type { CatalogDeps } from "../catalog/ports";
import type { CatalogRef, SearchItem, SearchPage } from "../catalog/types";
import { ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type { LibraryDeps } from "./mark-watched";

// "Ocultar o que já vi" no Descobrir (#417). O corte é por usuário e acontece
// depois do cache do catálogo: a chave e as páginas guardadas são as mesmas de
// quem não usa a opção, e nada da lista pessoal entra nelas.

// Com menos itens que isto, a página é completada com as seguintes.
export const DISCOVER_UNSEEN_MIN_ITEMS = 20;
// Teto de páginas do catálogo lidas num pedido, contando a primeira.
export const DISCOVER_UNSEEN_MAX_PAGES = 3;

export type UnseenDiscoverPage = SearchPage & {
  // Onde continuar sem repetir o que já veio: a página seguinte à última lida.
  // `null` quando não há mais.
  nextPage: number | null;
  // Algum título lido ficou de fora por já ter sido visto: a tela avisa quando
  // o trecho vem menor por causa disso, e não pelo fim do catálogo.
  cut: boolean;
};

export type DiscoverUnseenDeps = {
  catalog: CatalogDeps;
  inLibrary<T>(
    run: (deps: Pick<LibraryDeps, "library">) => Promise<T>,
  ): Promise<T>;
};

const refKey = (ref: CatalogRef) => `${ref.mediaType}:${ref.externalId}`;

// Recebe a mesma entrada de `discoverCatalog`. `page`, `totalPages` e
// `totalResults` são os do catálogo (contam também o que já foi visto); uma
// página pode voltar com mais ou menos de 20 itens, até nenhum.
export async function discoverUnseen(
  deps: DiscoverUnseenDeps,
  user: AuthenticatedUser,
  input: Record<string, unknown>,
): Promise<Result<UnseenDiscoverPage, DiscoverCatalogErrorCode>> {
  const first = await discoverCatalog(deps.catalog, input);
  if (!first.ok) return first;

  const { page, totalPages, totalResults } = first.value;
  const lastPage = Math.min(totalPages, DISCOVER_MAX_PAGE);
  const listed = new Set<string>();
  const items: SearchItem[] = [];
  let current = first.value.items;
  let lastRead = page;
  let cut = false;

  for (;;) {
    const unseen = await withoutSeen(deps, user, current);
    if (unseen.length < current.length) cut = true;
    for (const item of unseen) {
      // O provedor pode repetir um título em páginas vizinhas.
      if (listed.has(refKey(item.ref))) continue;
      listed.add(refKey(item.ref));
      items.push(item);
    }
    if (
      items.length >= DISCOVER_UNSEEN_MIN_ITEMS ||
      lastRead >= lastPage ||
      lastRead - page + 1 >= DISCOVER_UNSEEN_MAX_PAGES
    ) {
      break;
    }
    const next = await discoverCatalog(deps.catalog, {
      ...input,
      page: lastRead + 1,
    });
    // Catálogo fora do ar no meio: fica o que já veio, e `nextPage` aponta a
    // página que faltou.
    if (!next.ok) break;
    lastRead += 1;
    current = next.value.items;
  }

  return ok({
    page,
    totalPages,
    totalResults,
    items,
    cut,
    nextPage: lastRead < lastPage ? lastRead + 1 : null,
  });
}

// Título que ninguém abriu ainda não está no catálogo local, então ninguém o
// viu. A leitura dos ids externos fica fora da transação do usuário (a tabela
// não é legível por ele), como em `listRefsInLibrary`.
async function withoutSeen(
  deps: DiscoverUnseenDeps,
  user: AuthenticatedUser,
  items: SearchItem[],
): Promise<SearchItem[]> {
  if (items.length === 0) return items;
  const known = await deps.catalog.store.findTitlesByRefs(
    items.map((item) => item.ref),
  );
  if (known.length === 0) return items;
  const seen = new Set(
    await deps.inLibrary((d) =>
      d.library.findSeenTitleIds(
        user.id,
        known.map((k) => k.id),
      ),
    ),
  );
  const seenRefs = new Set(
    known.filter((k) => seen.has(k.id)).map((k) => refKey(k.ref)),
  );
  return items.filter((item) => !seenRefs.has(refKey(item.ref)));
}
