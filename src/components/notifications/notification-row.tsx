"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { refreshUnreadCountAction } from "@/app/_notifications/actions";
import type { NotificationView } from "@/app/_notifications/view";
import { acceptRequest, declineRequest } from "@/app/_follow/actions";
import { Icon } from "@/components/icon";
import { UserAvatar } from "@/components/profile/user-avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { NotificationsLabels } from "./labels";
import { relativeTime } from "./relative-time";

const fill = (text: string, name: string) => text.replace("{name}", () => name);

// Uma notificação (#826). A linha inteira é o alvo de toque (mínimo de 44 px) e
// marca como lida ao tocar. Não lida: ponto e texto em semibold, não só cor.
// O pedido de seguir traz Aceitar e Recusar na própria linha.
export function NotificationRow({
  item,
  labels,
  onOpen,
  onNavigate,
}: {
  item: NotificationView;
  labels: NotificationsLabels;
  onOpen: (id: string) => void;
  // Fecha o painel depois de tocar numa notificação que leva a outra tela.
  onNavigate?: () => void;
}) {
  const [answer, setAnswer] = useState<"accepted" | "declined" | null>(null);
  const [busy, startTransition] = useTransition();
  const name = item.actorName ?? "";

  function respond(action: "accept" | "decline") {
    if (busy || !item.followRequesterId) return;
    const followerId = item.followRequesterId;
    startTransition(async () => {
      try {
        const input = { followerId };
        const result =
          action === "accept"
            ? await acceptRequest(input)
            : await declineRequest(input);
        if (!result.ok && result.error.code !== "REQUEST_NOT_FOUND") {
          toast.error(result.error.message || labels.request.failed);
          return;
        }
        setAnswer(action === "accept" ? "accepted" : "declined");
        onOpen(item.id);
        void refreshUnreadCountAction();
      } catch {
        toast.error(labels.request.failed);
      }
    });
  }

  const body = (
    <>
      <span className="relative shrink-0">
        {item.actorName ? (
          <UserAvatar
            avatarUrl={item.actorAvatarUrl}
            displayName={item.actorName}
            handle={item.actorHandle}
          />
        ) : (
          <span className="grid size-control place-items-center rounded-full bg-muted text-muted-foreground">
            <Icon name="notifications" className="size-5" />
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn("text-sm", !item.read && "font-semibold")}>
          {item.actorName ? (
            <>
              <span className="font-semibold">{name}</span> {item.text}
            </>
          ) : (
            item.text
          )}
        </span>
        <time
          dateTime={item.createdAt}
          title={new Date(item.createdAt).toLocaleString("pt-BR")}
          className="text-xs text-muted-foreground"
        >
          {relativeTime(item.createdAt)}
        </time>
      </span>
      {!item.read ? (
        <>
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-full bg-primary"
          />
          <span className="sr-only">{labels.unread}</span>
        </>
      ) : null}
    </>
  );

  const rowClass =
    "flex min-h-touch w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset";

  return (
    <li className="flex flex-col">
      {answer ? (
        <p className="flex min-h-touch items-center gap-3 px-4 py-3 text-sm text-muted-foreground">
          <Icon name="check" className="size-5 shrink-0" />
          {fill(
            answer === "accepted"
              ? labels.request.accepted
              : labels.request.declined,
            name,
          )}
        </p>
      ) : item.href ? (
        <Link
          href={item.href}
          className={rowClass}
          onClick={() => {
            onOpen(item.id);
            onNavigate?.();
          }}
        >
          {body}
        </Link>
      ) : (
        <button
          type="button"
          className={cn(rowClass, "cursor-pointer")}
          onClick={() => onOpen(item.id)}
        >
          {body}
        </button>
      )}
      {!answer && item.followRequesterId ? (
        <div className="flex gap-2 px-4 pb-3 pl-16">
          <Button
            size="sm"
            disabled={busy}
            onClick={() => respond("accept")}
            aria-label={fill(labels.request.acceptAria, name)}
          >
            {labels.request.accept}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => respond("decline")}
            aria-label={fill(labels.request.declineAria, name)}
          >
            {labels.request.decline}
          </Button>
        </div>
      ) : null}
    </li>
  );
}
