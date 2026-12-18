"use client";

import { useRouter } from "next/navigation";
import { SegmentedControl } from "@/components/segmented-control";
import { FilterMenu } from "@/components/filter-menu";

export type PersonLibraryKind = "tudo" | "series" | "filmes";
export type PersonLibraryViewValue = "grouped" | "posters" | "list";

// Valor na URL de cada visão; a padrão (por situação) fica fora dela.
const VIEW_PARAM: Record<PersonLibraryViewValue, string | undefined> = {
  grouped: undefined,
  posters: "posteres",
  list: "lista",
};

type Option = { value: string; label: string };

// Filtros da biblioteca de outra pessoa (#761): um segmentado Tudo/Séries/
// Filmes e, ao lado, um botão circular de filtro com a visualização e a situação num menu (visualização e situação, em grupos). A
// escolha vive na URL (a lista vem do servidor): trocar navega, sem manter a
// página por cursor. Com uma situação escolhida, um ponto no botão avisa que há
// filtro ativo.
export function PersonLibraryFilters({
  base,
  kind,
  view,
  status,
  kindOptions,
  viewOptions,
  statusOptions,
  labels,
}: {
  base: string;
  kind: PersonLibraryKind;
  view: PersonLibraryViewValue;
  status: string | undefined;
  kindOptions: readonly { value: PersonLibraryKind; label: string }[];
  viewOptions: readonly { value: PersonLibraryViewValue; label: string }[];
  statusOptions: readonly Option[];
  labels: { kind: string; filter: string; view: string; status: string };
}) {
  const router = useRouter();

  function go(next: {
    kind?: PersonLibraryKind;
    view?: PersonLibraryViewValue;
    status?: string;
  }) {
    const nextKind = next.kind ?? kind;
    const nextStatus = "status" in next ? next.status : status;
    const qs = new URLSearchParams();
    if (nextKind !== "tudo") qs.set("tipo", nextKind);
    const nextView = VIEW_PARAM[next.view ?? view];
    if (nextView) qs.set("visao", nextView);
    if (nextStatus) qs.set("situacao", nextStatus);
    const text = qs.toString();
    router.push(text ? `${base}?${text}` : base, { scroll: false });
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <SegmentedControl
        value={kind}
        onChange={(next) => go({ kind: next })}
        ariaLabel={labels.kind}
        options={kindOptions}
      />
      <FilterMenu
        label={labels.filter}
        count={(status ? 1 : 0) + (view !== "grouped" ? 1 : 0)}
        groups={[
          {
            label: labels.view,
            value: view,
            onChange: (value) => go({ view: value as PersonLibraryViewValue }),
            options: viewOptions,
          },
          {
            label: labels.status,
            value: status ?? "",
            onChange: (value) => go({ status: value || undefined }),
            options: statusOptions,
          },
        ]}
      />
    </div>
  );
}
