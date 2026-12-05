import {
  refsInLibraryInputSchema,
  titleLibraryStateInputSchema,
} from "@/contracts/library";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import { CATALOG_COUNTRY, type CatalogRef } from "../catalog/types";
import type { CatalogDeps } from "../catalog/ports";
import type { LibraryDeps } from "./mark-watched";
import type { TitleLibraryState } from "./ports";
import type { LibraryStatus } from "./values";
import { todayIn } from "./watch-date";

// Leitura para as telas (Fase 1.4): o que o usuário já viu de um título.
export async function getTitleLibraryState(
  deps: Pick<LibraryDeps, "library">,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<TitleLibraryState, "INVALID_INPUT">> {
  const parsed = titleLibraryStateInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Título inválido.");
  return ok(await deps.library.getTitleState(user.id, parsed.data.titleId));
}

// Episódios regulares lançados que o usuário ainda não viu, para a tela
// perguntar sobre os anteriores ao marcar um episódio sem consultar o
// servidor no clique.
export async function listUnwatchedEpisodes(
  deps: LibraryDeps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<
  Result<{ seasonNumber: number; episodeNumber: number }[], "INVALID_INPUT">
> {
  const parsed = titleLibraryStateInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Título inválido.");
  return ok(
    await deps.library.listUnwatchedReleased(
      user.id,
      parsed.data.titleId,
      todayIn(CATALOG_COUNTRY, deps.now()),
    ),
  );
}

// Situação, na biblioteca do usuário, de uma referência de título.
export type RefLibraryStatus = {
  ref: CatalogRef;
  // Id do título no catálogo: a ação rápida precisa dele para remover.
  titleId: string;
  status: LibraryStatus;
  // Oculto da lista da biblioteca (o menu da busca oferece "Mostrar de novo").
  hidden: boolean;
};

// Das referências (resultados de busca), as que já estão na biblioteca do
// usuário e em que situação (Quero ver, Assistindo, Pausado, Abandonado ou
// Assistido), para a tela mostrar o estado e a ação rápida certos. Referência
// fora da biblioteca não aparece no resultado. Os ids do catálogo vêm de fora
// da transação do usuário (a tabela de ids externos não é legível por ele);
// título que ninguém abriu ainda não está na biblioteca.
export async function listRefsInLibrary(
  deps: {
    catalog: Pick<CatalogDeps, "store">;
    inLibrary<T>(
      run: (deps: Pick<LibraryDeps, "library">) => Promise<T>,
    ): Promise<T>;
  },
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<RefLibraryStatus[], "INVALID_INPUT">> {
  const parsed = refsInLibraryInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Dados inválidos.");
  const known = await deps.catalog.store.findTitlesByRefs(parsed.data.refs);
  if (known.length === 0) return ok([]);
  const statuses = new Map(
    (
      await deps.inLibrary((d) =>
        d.library.findTitleStatusesInLibrary(
          user.id,
          known.map((k) => k.id),
        ),
      )
    ).map((r) => [r.titleId, r]),
  );
  return ok(
    known.flatMap((k) => {
      const found = statuses.get(k.id);
      return found
        ? [
            {
              ref: k.ref,
              titleId: k.id,
              status: found.status,
              hidden: found.hidden,
            },
          ]
        : [];
    }),
  );
}
