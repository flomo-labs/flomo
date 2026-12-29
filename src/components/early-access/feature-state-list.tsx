"use client";

import { toast } from "sonner";
import { setFeatureState } from "@/app/_early-access/actions";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FEATURE_STATES, type FeatureState } from "@/contracts/early-access";
import { fill, formatShortDate, type AdminLabels } from "./labels";
import { useEarlyAccessAction } from "./use-early-access-action";

export type FeatureItem = {
  key: string;
  name: string;
  description: string | null;
  state: FeatureState;
  // Desde quando está no estado atual e há quantos dias (`null`: desligada).
  since: Date | null;
  days: number | null;
};

// Funcionalidades em tabela (#851): nome, chave, estado editável na própria
// célula (desligada, acesso antecipado, para todos) e quantas pessoas veem.
// Vale na próxima requisição, sem deploy. "Quem vê": ninguém (desligada), as
// pessoas do programa (acesso antecipado, `memberCount`) ou todo mundo.
export function FeatureStateList({
  features,
  memberCount,
  labels,
}: {
  features: FeatureItem[];
  memberCount: number;
  labels: AdminLabels;
}) {
  const { pending, run } = useEarlyAccessAction(labels.failed);
  const stateLabel: Record<FeatureState, string> = {
    off: labels.stateOff,
    early_access: labels.stateEarlyAccess,
    all: labels.stateAll,
  };
  const audience = (state: FeatureState) =>
    state === "off"
      ? labels.audienceNobody
      : state === "all"
        ? labels.audienceEveryone
        : fill(labels.audienceMembers, { count: memberCount });
  const sinceText = ({ since, days }: FeatureItem) => {
    if (!since || days === null) return labels.sinceNone;
    const text =
      days === 0
        ? labels.sinceToday
        : days === 1
          ? labels.sinceOneDay
          : labels.sinceDays;
    return fill(text, { date: formatShortDate(since), days });
  };

  const columns: DataTableColumn<FeatureItem>[] = [
    {
      id: "name",
      header: labels.featureColumn,
      primary: true,
      sortValue: (f) => f.name,
      cell: (f) => (
        <span className="flex min-w-0 flex-col">
          <span className="font-medium break-words">{f.name}</span>
          {f.description ? (
            <span className="text-sm font-normal text-muted-foreground break-words">
              {f.description}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      id: "key",
      header: labels.keyColumn,
      sortValue: (f) => f.key,
      cell: (f) => <code className="text-xs break-all">{f.key}</code>,
    },
    {
      id: "state",
      header: labels.stateColumn,
      sortValue: (f) => stateLabel[f.state],
      cell: (f) => (
        <Select
          value={f.state}
          disabled={pending}
          onValueChange={(next) =>
            run(
              () => setFeatureState({ key: f.key, state: next }),
              () => toast.success(fill(labels.stateChanged, { name: f.name })),
            )
          }
        >
          <SelectTrigger aria-label={fill(labels.stateAria, { name: f.name })}>
            <SelectValue>{stateLabel[f.state]}</SelectValue>
          </SelectTrigger>
          <SelectContent align="end">
            {FEATURE_STATES.map((state) => (
              <SelectItem key={state} value={state}>
                {stateLabel[state]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ),
    },
    {
      id: "since",
      header: labels.sinceColumn,
      sortValue: (f) => f.since?.getTime() ?? null,
      cell: sinceText,
    },
    {
      id: "audience",
      header: labels.audienceColumn,
      cell: (f) => audience(f.state),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={features}
      getRowKey={(f) => f.key}
      caption={labels.featuresTitle}
      empty={labels.featuresEmpty}
    />
  );
}
