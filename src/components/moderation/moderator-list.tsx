"use client";

import { toast } from "sonner";
import {
  grantModeratorPermission,
  removeModerator,
  revokeModeratorPermission,
} from "@/app/_moderation/roles-actions";
import { fill } from "@/components/early-access/labels";
import { PersonIdentity } from "@/components/early-access/person-identity";
import { useEarlyAccessAction } from "@/components/early-access/use-early-access-action";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Switch } from "@/components/ui/switch";
import { MODERATOR_PERMISSIONS } from "@/contracts/moderation";
import type { Moderator } from "@/domain/roles/ports";
import type { ModeratorLabels } from "./labels";

function displayName(moderator: Moderator, labels: ModeratorLabels) {
  const profile = moderator.profile;
  return (
    profile?.displayName ??
    profile?.handle ??
    `${labels.noHandle} (${moderator.userId.slice(0, 8)})`
  );
}

// Moderadores atuais em tabela (#850, piloto do DataTable): uma pessoa por
// linha, uma coluna com interruptor por permissão (a lista vem de
// `MODERATOR_PERMISSIONS`: permissão nova vira coluna sem mudar a tela) e
// Remover. No celular cada pessoa vira um cartão. Quem decide é o banco; a
// tela só mostra a resposta.
export function ModeratorList({
  moderators,
  labels,
}: {
  moderators: Moderator[];
  labels: ModeratorLabels;
}) {
  const { pending, run } = useEarlyAccessAction(labels.failed);
  const permissionLabels: Record<string, string> = labels.permissions;

  const columns: DataTableColumn<Moderator>[] = [
    {
      id: "person",
      header: labels.personColumn,
      primary: true,
      sortValue: (m) => displayName(m, labels),
      cell: (m) => (
        <PersonIdentity
          profile={m.profile}
          fallbackName={displayName(m, labels)}
        />
      ),
    },
    ...MODERATOR_PERMISSIONS.map((permission): DataTableColumn<Moderator> => {
      const label = permissionLabels[permission] ?? permission;
      return {
        id: permission,
        header: label,
        cell: (m) => (
          <Switch
            checked={m.permissions.includes(permission)}
            disabled={pending}
            aria-label={fill(labels.permissionAria, {
              name: displayName(m, labels),
              permission: label,
            })}
            onCheckedChange={(next) =>
              run(
                () =>
                  (next ? grantModeratorPermission : revokeModeratorPermission)(
                    {
                      userId: m.userId,
                      permission,
                    },
                  ),
                () => toast.success(labels.permissionSaved),
              )
            }
          />
        ),
      };
    }),
  ];

  return (
    <DataTable
      columns={columns}
      rows={moderators}
      getRowKey={(m) => m.userId}
      caption={labels.tableCaption}
      actionsHeader={labels.remove}
      mobileActionsInTitle
      collapsibleDetails={{
        show: (m) =>
          fill(labels.showPermissions, { name: displayName(m, labels) }),
        hide: (m) =>
          fill(labels.hidePermissions, { name: displayName(m, labels) }),
      }}
      empty={labels.empty}
      actions={(m) => {
        const name = displayName(m, labels);
        return (
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            aria-label={fill(labels.removeAria, { name })}
            onClick={() =>
              run(
                () => removeModerator(m.userId),
                () => toast.success(fill(labels.removed, { name })),
              )
            }
          >
            {labels.remove}
          </Button>
        );
      }}
    />
  );
}
