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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";

export type PersonLibraryKind = "tudo" | "series" | "filmes";

type Option = { value: string; label: string };

// Filtros da biblioteca de outra pessoa (#761): um segmentado Tudo/Séries/
// Filmes e, ao lado, um botão circular de filtro com a situação num menu. A
// escolha vive na URL (a lista vem do servidor): trocar navega, sem manter a
// página por cursor. Com uma situação escolhida, um ponto no botão avisa que há
// filtro ativo.
export function PersonLibraryFilters({
  base,
  kind,
  status,
  kindOptions,
  statusOptions,
  labels,
}: {
  base: string;
  kind: PersonLibraryKind;
  status: string | undefined;
  kindOptions: readonly { value: PersonLibraryKind; label: string }[];
  statusOptions: readonly Option[];
  labels: { kind: string; filter: string; status: string };
}) {
  const router = useRouter();

  function go(next: { kind?: PersonLibraryKind; status?: string }) {
    const nextKind = next.kind ?? kind;
    const nextStatus = "status" in next ? next.status : status;
    const qs = new URLSearchParams();
    if (nextKind !== "tudo") qs.set("tipo", nextKind);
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
          {status ? (
            <span
              aria-hidden
              className="absolute top-0 right-0 size-2.5 rounded-full border-2 border-background bg-primary"
            />
          ) : null}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{labels.status}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={status ?? ""}
              onValueChange={(value) => go({ status: value || undefined })}
            >
              {statusOptions.map((o) => (
                <DropdownMenuRadioItem key={o.value} value={o.value}>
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
