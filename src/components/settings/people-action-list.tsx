"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { UserAvatar } from "@/components/profile/user-avatar";
import { Button } from "@/components/ui/button";

export type PeopleActionListItem = {
  profileId: string;
  handle: string;
  displayName: string | null;
  avatarUrl?: string | null;
};

export type PeopleActionListLabels = {
  empty: string;
  action: string;
  // Nome acessível ({name}).
  actionAria: string;
  // Aviso ({name}).
  done: string;
  failed: string;
};

const fill = (text: string, name: string) =>
  text.replaceAll("{name}", () => name);

// Lista de pessoas em Configurações (bloqueadas e silenciadas), com um botão
// que desfaz em cada uma. Só nome, handle e foto. A pessoa some da lista
// depois da ação.
export function PeopleActionList({
  people,
  labels,
  action,
}: {
  people: PeopleActionListItem[];
  labels: PeopleActionListLabels;
  // Server Action que desfaz (desbloquear, deixar de silenciar).
  action: (input: {
    profileId: string;
  }) => Promise<{ ok: true } | { ok: false; error: { message: string } }>;
}) {
  const [items, setItems] = useState(people);
  const [pending, startTransition] = useTransition();

  function remove(item: PeopleActionListItem) {
    if (pending) return;
    const name = item.displayName ?? `@${item.handle}`;
    startTransition(async () => {
      try {
        const result = await action({ profileId: item.profileId });
        if (!result.ok) {
          toast.error(result.error.message || labels.failed);
          return;
        }
        setItems((prev) => prev.filter((i) => i.profileId !== item.profileId));
        toast.success(fill(labels.done, name));
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">{labels.empty}</p>;
  }
  return (
    <SettingsRows>
      {items.map((item) => {
        const name = item.displayName ?? `@${item.handle}`;
        return (
          <SettingsRow key={item.profileId}>
            <Link
              href={`/@${item.handle}`}
              className="flex min-w-0 flex-1 items-center gap-3"
            >
              <UserAvatar
                avatarUrl={item.avatarUrl}
                displayName={item.displayName}
                handle={item.handle}
              />
              <span className="flex min-w-0 flex-col">
                <span className="font-medium break-words">{name}</span>
                <span className="text-sm text-muted-foreground break-words">
                  @{item.handle}
                </span>
              </span>
            </Link>
            <Button
              size="sm"
              variant="outline"
              disabled={pending}
              aria-label={fill(labels.actionAria, name)}
              onClick={() => remove(item)}
            >
              {labels.action}
            </Button>
          </SettingsRow>
        );
      })}
    </SettingsRows>
  );
}
