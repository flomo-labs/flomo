"use client";

import { useRouter } from "next/navigation";
import { SegmentedControl } from "@/components/segmented-control";
import { Icon } from "@/components/icon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";

// Mesmo padrão do menu da foto: no celular o item é largo, com alvo de toque.
const ITEM = "max-md:min-h-touch max-md:rounded-none max-md:px-4";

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
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <IconButton aria-label={labels.filter} className="relative" />
          }
        >
          <Icon name="filterOutline" />
          {status || view !== "grouped" ? (
            <span
              aria-hidden
              className="absolute top-0 right-0 size-2.5 rounded-full border-2 border-background bg-primary"
            />
          ) : null}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={8}
          className="w-64 max-w-[calc(100vw-1rem)] max-md:max-h-[min(28rem,var(--available-height))] max-md:p-0 md:w-auto md:min-w-48"
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel className="max-md:px-4">
              {labels.view}
            </DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={view}
              onValueChange={(value) =>
                go({ view: value as PersonLibraryViewValue })
              }
            >
              {viewOptions.map((o) => (
                <DropdownMenuRadioItem
                  key={o.value}
                  value={o.value}
                  className={ITEM}
                >
                  {o.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel className="max-md:px-4">
              {labels.status}
            </DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={status ?? ""}
              onValueChange={(value) => go({ status: value || undefined })}
            >
              {statusOptions.map((o) => (
                <DropdownMenuRadioItem
                  key={o.value}
                  value={o.value}
                  className={ITEM}
                >
                  {o.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
