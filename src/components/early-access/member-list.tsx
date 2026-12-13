"use client";

import { toast } from "sonner";
import { revokeAccess } from "@/app/_early-access/actions";
import type { ProfileSummary } from "@/domain/early-access/ports";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { PersonIdentity } from "./person-identity";
import { fill, formatShortDate, personName, type AdminLabels } from "./labels";
import { useEarlyAccessAction } from "./use-early-access-action";

export type MemberItem = {
  userId: string;
  profile: ProfileSummary | null;
  source: "manual" | "request" | "invite";
  createdAt: Date;
};

// Quem está no programa, em tabela (#851): pessoa, origem, data e Revogar.
// Revogar vale na próxima requisição da pessoa e não apaga nada do que ela
// criou. No celular o Revogar fica ao lado do nome e o chevron recolhe origem
// e data (mesmo padrão dos moderadores).
export function MemberList({
  members,
  labels,
}: {
  members: MemberItem[];
  labels: AdminLabels;
}) {
  const { pending, run } = useEarlyAccessAction(labels.failed);
  const sourceLabel = {
    manual: labels.sourceManual,
    request: labels.sourceRequest,
    invite: labels.sourceInvite,
  } as const;

  const columns: DataTableColumn<MemberItem>[] = [
    {
      id: "person",
      header: labels.personColumn,
      primary: true,
      sortValue: (m) => personName(m, labels),
      cell: (m) => (
        <PersonIdentity
          profile={m.profile}
          fallbackName={personName(m, labels)}
        />
      ),
    },
    {
      id: "source",
      header: labels.sourceColumn,
      sortValue: (m) => sourceLabel[m.source],
      cell: (m) => sourceLabel[m.source],
    },
    {
      id: "date",
      header: labels.dateColumn,
      sortValue: (m) => m.createdAt.getTime(),
      cell: (m) => formatShortDate(m.createdAt),
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={members}
      getRowKey={(m) => m.userId}
      caption={labels.membersTitle}
      actionsHeader={labels.revoke}
      mobileActionsInTitle
      collapsibleDetails={{
        show: (m) => fill(labels.showDetails, { name: personName(m, labels) }),
        hide: (m) => fill(labels.hideDetails, { name: personName(m, labels) }),
      }}
      empty={labels.membersEmpty}
      actions={(member) => {
        const name = personName(member, labels);
        return (
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            aria-label={fill(labels.revokeAria, { name })}
            onClick={() =>
              run(
                () => revokeAccess({ userId: member.userId }),
                () => toast.success(fill(labels.revoked, { name })),
              )
            }
          >
            {labels.revoke}
          </Button>
        );
      }}
    />
  );
}
