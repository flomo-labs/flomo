"use client";

import { toast } from "sonner";
import { revokeAccess } from "@/app/_early-access/actions";
import type { ProfileSummary } from "@/domain/early-access/ports";
import { Button } from "@/components/ui/button";
import { PersonIdentity } from "./person-identity";
import { fill, personName, type AdminLabels } from "./labels";
import { useEarlyAccessAction } from "./use-early-access-action";

export type MemberItem = {
  userId: string;
  profile: ProfileSummary | null;
  source: "manual" | "request" | "invite";
  createdAt: Date;
};

// Quem está no programa, com Revogar em cada linha. Revogar vale na próxima
// requisição da pessoa e não apaga nada do que ela criou.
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

  if (members.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{labels.membersEmpty}</p>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {members.map((member) => {
        const name = personName(member, labels);
        return (
          <li
            key={member.userId}
            className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface shadow-card p-3"
          >
            <PersonIdentity profile={member.profile} fallbackName={name}>
              <span className="text-sm text-muted-foreground">
                {sourceLabel[member.source]}
              </span>
            </PersonIdentity>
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
          </li>
        );
      })}
    </ul>
  );
}
