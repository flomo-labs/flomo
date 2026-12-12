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
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { MODERATOR_PERMISSIONS } from "@/contracts/moderation";
import type { Moderator } from "@/domain/roles/ports";
import type { ModeratorLabels } from "./labels";

// Moderadores atuais, com um interruptor por permissão (a lista vem de
// `MODERATOR_PERMISSIONS`: permissão nova aparece sem mudar a tela) e Remover.
// Quem decide é o banco; a tela só mostra a resposta.
export function ModeratorList({
  moderators,
  labels,
}: {
  moderators: Moderator[];
  labels: ModeratorLabels;
}) {
  const { pending, run } = useEarlyAccessAction(labels.failed);
  const permissionLabels: Record<string, string> = labels.permissions;

  if (moderators.length === 0) {
    return <p className="text-sm text-muted-foreground">{labels.empty}</p>;
  }
  return (
    <SettingsRows>
      {moderators.map((moderator) => {
        const profile = moderator.profile;
        const name =
          profile?.displayName ??
          profile?.handle ??
          `${labels.noHandle} (${moderator.userId.slice(0, 8)})`;
        return (
          <SettingsRow key={moderator.userId} className="items-start">
            <PersonIdentity profile={profile} fallbackName={name} />
            <ul className="flex w-full flex-col gap-2 sm:w-auto">
              {MODERATOR_PERMISSIONS.map((permission) => {
                const label = permissionLabels[permission] ?? permission;
                const checked = moderator.permissions.includes(permission);
                return (
                  <li
                    key={permission}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-sm">{label}</span>
                    <Switch
                      checked={checked}
                      disabled={pending}
                      aria-label={fill(labels.permissionAria, {
                        name,
                        permission: label,
                      })}
                      onCheckedChange={(next) =>
                        run(
                          () =>
                            (next
                              ? grantModeratorPermission
                              : revokeModeratorPermission)({
                              userId: moderator.userId,
                              permission,
                            }),
                          () => toast.success(labels.permissionSaved),
                        )
                      }
                    />
                  </li>
                );
              })}
            </ul>
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              aria-label={fill(labels.removeAria, { name })}
              onClick={() =>
                run(
                  () => removeModerator(moderator.userId),
                  () => toast.success(fill(labels.removed, { name })),
                )
              }
            >
              {labels.remove}
            </Button>
          </SettingsRow>
        );
      })}
    </SettingsRows>
  );
}
