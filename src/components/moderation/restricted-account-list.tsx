"use client";

import { PersonIdentity } from "@/components/early-access/person-identity";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import type { SanctionAccount } from "@/domain/moderation/ports";
import { fill, type AccountLabels } from "./labels";
import { RestrictionBadge } from "./restriction-badge";

// Contas com suspensão ou banimento em vigor (#964), em `DataTable`: a linha e
// o botão abrem as sanções da pessoa.
export function RestrictedAccountList({
  accounts,
  empty,
  onManage,
  labels,
}: {
  accounts: SanctionAccount[];
  empty: string;
  onManage: (account: SanctionAccount) => void;
  labels: AccountLabels;
}) {
  const nameOf = (a: SanctionAccount) => a.displayName ?? a.handle;

  const columns: DataTableColumn<SanctionAccount>[] = [
    {
      id: "account",
      header: labels.accountColumn,
      primary: true,
      sortValue: nameOf,
      cell: (a) => <PersonIdentity profile={a} fallbackName={a.handle} />,
    },
    {
      id: "restriction",
      header: labels.restrictionColumn,
      // Suspensões pelo fim do prazo; banimentos por último.
      sortValue: (a) =>
        a.restriction?.endsAt?.getTime() ?? Number.MAX_SAFE_INTEGER,
      cell: (a) => (
        <RestrictionBadge restriction={a.restriction} labels={labels} />
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={accounts}
      getRowKey={(a) => a.userId}
      caption={labels.listTitle}
      actionsHeader={labels.manage}
      mobileActionsInTitle
      empty={empty}
      onRowClick={onManage}
      rowLabel={(a) => fill(labels.manageAria, { name: nameOf(a) })}
      actions={(a) => (
        <Button
          size="sm"
          variant="outline"
          aria-label={fill(labels.manageAria, { name: nameOf(a) })}
          onClick={() => onManage(a)}
        >
          {labels.manage}
        </Button>
      )}
    />
  );
}
