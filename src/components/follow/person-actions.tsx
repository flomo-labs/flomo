"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { FollowStatus } from "@/contracts/follow";
import {
  RemoveFollowerDialog,
  type RemoveFollowerLabels,
} from "./remove-follower-dialog";
import {
  fillName,
  useFollowToggle,
  type FollowToggleLabels,
} from "./use-follow-toggle";
import { UnfollowDialog } from "./unfollow-dialog";

// O que fica à direita de cada pessoa nas listas: o botão Seguir / Seguir de
// volta / Seguindo / Solicitado e, na lista de seguidores do próprio dono, o
// menu "⋯" com "Remover seguidor" (com confirmação).
export function PersonActions({
  profileId,
  name,
  status,
  followsYou = false,
  labels,
  menuLabel,
  removeLabels = null,
  onRemoved,
}: {
  profileId: string;
  // Nome para os avisos e nomes acessíveis.
  name: string;
  status: FollowStatus | null;
  followsYou?: boolean;
  labels: FollowToggleLabels;
  // Nome acessível do gatilho, com `{name}`.
  menuLabel: string;
  // Só na lista de seguidores do dono; sem isso não há "Remover seguidor".
  removeLabels?: RemoveFollowerLabels | null;
  onRemoved?: (deleted: boolean) => void;
}) {
  const [removeOpen, setRemoveOpen] = useState(false);
  const {
    current,
    text,
    pending,
    toggle,
    confirmUnfollow,
    confirmOpen,
    setConfirmOpen,
    aria,
  } = useFollowToggle({
    profileId,
    name,
    status,
    followsYou,
    labels,
  });

  return (
    <>
      <Button
        variant={current === null ? "default" : "secondary"}
        size="sm"
        className="rounded-full"
        onClick={toggle}
        disabled={pending}
        aria-label={aria}
        title={aria}
      >
        {pending ? <Spinner /> : null}
        {text}
      </Button>
      {removeLabels ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={fillName(menuLabel, name)}
            disabled={pending}
            className="grid size-control-sm shrink-0 place-items-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 pointer-coarse:size-touch"
          >
            <Icon name="ellipsisVertical" className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-auto min-w-56 max-w-[calc(100vw-1rem)]"
          >
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setRemoveOpen(true)}
            >
              {removeLabels.menuItem}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      <UnfollowDialog
        name={name}
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        pending={pending}
        onConfirm={confirmUnfollow}
        labels={labels}
      />
      {removeLabels ? (
        <RemoveFollowerDialog
          followerId={profileId}
          name={name}
          open={removeOpen}
          onOpenChange={setRemoveOpen}
          labels={removeLabels}
          onRemoved={onRemoved}
        />
      ) : null}
    </>
  );
}
