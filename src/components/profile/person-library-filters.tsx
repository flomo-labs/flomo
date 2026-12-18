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

// Filtros da biblioteca de outra pessoa (#761, #898), no mesmo padrão da
// Biblioteca própria: o segmentado troca só a visão (Por situação, Pôsteres,
// Lista) e o botão "Filtros" abre o menu com o tipo (Tudo/Séries/Filmes) e a
// situação. A escolha vive na URL (a lista vem do servidor): trocar navega,
// sem manter a página por cursor. O botão mostra quantos grupos estão fora do
// padrão.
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
        value={view}
        onChange={(next) => go({ view: next })}
        ariaLabel={labels.view}
        options={viewOptions}
      />
      <FilterMenu
        label={labels.filter}
        count={(kind !== "tudo" ? 1 : 0) + (status ? 1 : 0)}
        groups={[
          {
            label: labels.kind,
            value: kind,
            onChange: (value) => go({ kind: value as PersonLibraryKind }),
            options: kindOptions,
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
