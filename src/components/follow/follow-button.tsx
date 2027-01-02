"use client";

import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Spinner } from "@/components/ui/spinner";
import type { FollowStatus } from "@/contracts/follow";
import { UnfollowDialog } from "./unfollow-dialog";
import { useFollowToggle, type FollowToggleLabels } from "./use-follow-toggle";

export type FollowButtonLabels = FollowToggleLabels;

// Seguir (ou Seguir de volta) / Seguindo / Solicitado no perfil de outra
// pessoa. Clicar em "Seguindo" deixa de seguir e em "Solicitado" cancela o
// pedido (lógica em `useFollowToggle`).
export function FollowButton({
  profileId,
  name,
  status,
  followsYou = false,
  labels,
  pill = false,
  className,
}: {
  profileId: string;
  // Nome para os avisos e nomes acessíveis.
  name: string;
  status: FollowStatus | null;
  // A pessoa do perfil segue quem está logado: o botão vira "Seguir de volta".
  followsYou?: boolean;
  labels: FollowButtonLabels;
  // Pílula: cartão do perfil.
  pill?: boolean;
  className?: string;
}) {
  const {
    current,
    pending,
    toggle,
    confirmUnfollow,
    confirmOpen,
    setConfirmOpen,
    text,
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
        // Sem destaque depois de seguir: o mesmo cinza do botão "…" ao lado.
        variant={current === null ? "default" : "outline"}
        // No cartão do perfil, a altura do botão "…" ao lado.
        size={pill ? "lg" : "sm"}
        className={cn(pill && "rounded-full", className)}
        onClick={toggle}
        disabled={pending}
        aria-label={aria}
        title={aria}
      >
        {pending ? (
          <Spinner />
        ) : pill && current === "accepted" ? (
          <Icon name="check" className="size-4" />
        ) : null}
        {text}
      </Button>
      <UnfollowDialog
        name={name}
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        pending={pending}
        onConfirm={confirmUnfollow}
        labels={labels}
      />
    </>
  );
}
