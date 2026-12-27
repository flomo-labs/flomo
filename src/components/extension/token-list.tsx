"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { revokeToken } from "@/app/_extension/actions";
import { fill } from "@/components/early-access/labels";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";

export type TokenListItem = {
  id: string;
  name: string;
  // Datas já formatadas no servidor.
  createdAt: string;
  lastUsedAt: string | null;
};

export type TokenListLabels = {
  empty: string;
  // Com {date}.
  createdAt: string;
  lastUsedAt: string;
  neverUsed: string;
  revoke: string;
  // Com {name}.
  revokeAria: string;
  revokeTitle: string;
  revokeDescription: string;
  cancel: string;
  revoked: string;
  failed: string;
};

// Tokens ativos da extensão, cada um com Revogar e confirmação. A lista vem do
// servidor, que a atualiza depois de gerar e de revogar.
export function TokenList({
  tokens,
  labels,
}: {
  tokens: TokenListItem[];
  labels: TokenListLabels;
}) {
  const [target, setTarget] = useState<TokenListItem | null>(null);
  const [pending, startTransition] = useTransition();

  function revoke(token: TokenListItem) {
    if (pending) return;
    startTransition(async () => {
      try {
        const result = await revokeToken({ tokenId: token.id });
        if (result.ok) toast.success(labels.revoked);
        else toast.error(result.error.message || labels.failed);
        setTarget(null);
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  return (
    <>
      {tokens.length === 0 ? (
        <p className="text-sm text-muted-foreground">{labels.empty}</p>
      ) : (
        <SettingsRows>
          {tokens.map((token) => (
            <SettingsRow key={token.id}>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium break-words">{token.name}</span>
                <span className="text-sm text-muted-foreground">
                  {fill(labels.createdAt, { date: token.createdAt })}
                  {" · "}
                  {token.lastUsedAt
                    ? fill(labels.lastUsedAt, { date: token.lastUsedAt })
                    : labels.neverUsed}
                </span>
              </span>
              <Button
                size="sm"
                variant="destructive"
                aria-label={fill(labels.revokeAria, { name: token.name })}
                onClick={() => setTarget(token)}
              >
                {labels.revoke}
              </Button>
            </SettingsRow>
          ))}
        </SettingsRows>
      )}

      <Dialog
        open={target !== null}
        onOpenChange={(open) => !open && !pending && setTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {fill(labels.revokeTitle, { name: target?.name ?? "" })}
            </DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DialogDescription>{labels.revokeDescription}</DialogDescription>
          </DialogBody>
          <DialogFooter>
            <DialogClose
              render={<Button variant="outline" disabled={pending} />}
            >
              {labels.cancel}
            </DialogClose>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => target && revoke(target)}
            >
              {pending ? <Spinner /> : null}
              {labels.revoke}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
