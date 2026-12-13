"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  createInviteCode,
  deactivateInviteCode,
} from "@/app/_early-access/actions";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  fill,
  formatShortDate as formatDate,
  type AdminLabels,
} from "./labels";
import { useEarlyAccessAction } from "./use-early-access-action";

export type InviteCodeItem = {
  id: string;
  maxUses: number;
  usedCount: number;
  expiresAt: Date | null;
  active: boolean;
  // Calculado no servidor (relógio da requisição).
  expired: boolean;
  createdAt: Date;
};

// "AAAA BBBB CCCC": o código aparece em grupos de 4.
const groupCode = (code: string) => code.match(/.{1,4}/g)?.join(" ") ?? code;

// Criar, ver e desativar códigos de convite. O texto do código só existe na
// resposta da criação: fica na tela até a pessoa fechar ou recarregar.
export function InviteCodeManager({
  codes,
  labels,
}: {
  codes: InviteCodeItem[];
  labels: AdminLabels;
}) {
  const [maxUses, setMaxUses] = useState("1");
  const [expires, setExpires] = useState("");
  const [newCode, setNewCode] = useState<string | null>(null);
  const { pending, run } = useEarlyAccessAction(labels.failed);

  const statusOf = (code: InviteCodeItem) =>
    !code.active
      ? labels.inactive
      : code.expired
        ? labels.expired
        : labels.active;
  const codeTitle = (code: InviteCodeItem) =>
    fill(labels.codeTitle, { date: formatDate(code.createdAt) });

  const columns: DataTableColumn<InviteCodeItem>[] = [
    {
      id: "status",
      header: labels.statusColumn,
      primary: true,
      sortValue: (code) => statusOf(code),
      cell: (code) => <span className="font-medium">{statusOf(code)}</span>,
    },
    {
      id: "uses",
      header: labels.usesColumn,
      sortValue: (code) => code.usedCount,
      cell: (code) =>
        fill(labels.uses, { used: code.usedCount, max: code.maxUses }),
    },
    {
      id: "expires",
      header: labels.expiresColumn,
      sortValue: (code) => code.expiresAt?.getTime(),
      cell: (code) =>
        code.expiresAt ? formatDate(code.expiresAt) : labels.noExpiry,
    },
    {
      id: "created",
      header: labels.createdColumn,
      sortValue: (code) => code.createdAt.getTime(),
      cell: (code) => formatDate(code.createdAt),
    },
  ];

  function create() {
    const uses = Number(maxUses);
    // Validade até o fim do dia escolhido, no horário do navegador.
    const expiresAt = expires
      ? new Date(`${expires}T23:59:59`).toISOString()
      : undefined;
    run(
      () => createInviteCode({ maxUses: uses, expiresAt }),
      (value) => {
        setNewCode(value.code);
        toast.success(labels.codeCreated);
      },
      (code) => {
        if (code !== "INVALID_INPUT") return false;
        toast.error(labels.invalidCodeInput);
        return true;
      },
    );
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(labels.copied);
    } catch {
      toast.error(labels.failed);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          create();
        }}
      >
        <FormField id="code-max-uses" label={labels.maxUsesLabel}>
          {(control) => (
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={1000}
              value={maxUses}
              onChange={(event) => setMaxUses(event.target.value)}
              {...control}
            />
          )}
        </FormField>
        <FormField id="code-expires" label={labels.expiresLabel}>
          {(control) => (
            <Input
              type="date"
              value={expires}
              onChange={(event) => setExpires(event.target.value)}
              {...control}
            />
          )}
        </FormField>
        <Button type="submit" size="lg" disabled={pending}>
          {labels.createCode}
        </Button>
      </form>

      {newCode ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3"
        >
          <span className="flex flex-col">
            <span className="text-xs text-muted-foreground">
              {labels.newCodeLabel}
            </span>
            <code className="text-lg font-semibold tracking-wider">
              {groupCode(newCode)}
            </code>
          </span>
          <span className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => copy(newCode)}>
              {labels.copy}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setNewCode(null)}
            >
              {labels.close}
            </Button>
          </span>
        </div>
      ) : null}

      <DataTable
        columns={columns}
        rows={codes}
        getRowKey={(code) => code.id}
        caption={labels.codesTitle}
        actionsHeader={labels.deactivate}
        mobileActionsInTitle
        collapsibleDetails={{
          show: (code) => fill(labels.showDetails, { name: codeTitle(code) }),
          hide: (code) => fill(labels.hideDetails, { name: codeTitle(code) }),
        }}
        empty={labels.codesEmpty}
        actions={(code) =>
          code.active ? (
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              aria-label={fill(labels.deactivateAria, {
                date: formatDate(code.createdAt),
              })}
              onClick={() =>
                run(
                  () => deactivateInviteCode({ codeId: code.id }),
                  () => toast.success(labels.deactivated),
                )
              }
            >
              {labels.deactivate}
            </Button>
          ) : null
        }
      />
    </div>
  );
}
