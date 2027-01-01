import { getCurrentUser } from "@/app/_auth/session";
import { loadRefsInLibrary } from "@/app/_library/queries";
import { QuickAddButton } from "@/components/catalog/quick-add-button";
import { getQuickAddLabels } from "@/components/catalog/quick-add-labels";
import type { CatalogRef } from "@/domain/catalog/types";
import { getDb } from "@/infra/db/client";
import { listProviderRefs } from "@/infra/db/popular-titles-repository";

// As mesmas ações para listas de títulos do catálogo (id interno).
export async function getTitlePosterActions(
  items: { titleId: string; name: string }[],
) {
  let refs: Awaited<ReturnType<typeof listProviderRefs>> = [];
  try {
    refs = await listProviderRefs(
      getDb(),
      items.map((item) => item.titleId),
    );
  } catch (error) {
    console.error("Falha ao ler as referências dos títulos:", error);
  }
  const byId = new Map(refs.map((r) => [r.titleId, r]));
  return getPosterActions(
    items.map((item) => {
      const ref = byId.get(item.titleId);
      return ref
        ? {
            ref: {
              mediaType: ref.mediaType as CatalogRef["mediaType"],
              externalId: ref.externalId,
            },
            title: item.name,
          }
        : null;
    }),
  );
}

// O "+" dos pôsteres do Descobrir (#1234): um botão por item, na ordem dada,
// com a situação na biblioteca lida numa consulta só. `null` onde não há a
// referência do provedor.
export async function getPosterActions(
  items: ({ ref: CatalogRef; title: string } | null)[],
) {
  const refs = items.flatMap((item) => (item ? [item.ref] : []));
  const user = await getCurrentUser();
  const owned =
    user && refs.length > 0
      ? ((await loadRefsInLibrary(user, refs)) ?? [])
      : [];
  const key = (ref: CatalogRef) => `${ref.mediaType}-${ref.externalId}`;
  const states = new Map(
    owned.map((r) => [
      key(r.ref),
      { status: r.status, titleId: r.titleId, hidden: r.hidden },
    ]),
  );
  const labels = await getQuickAddLabels();
  return items.map((item) =>
    item ? (
      <QuickAddButton
        key={key(item.ref)}
        target={item.ref}
        title={item.title}
        state={states.get(key(item.ref)) ?? null}
        variant="poster"
        labels={labels}
      />
    ) : null,
  );
}
