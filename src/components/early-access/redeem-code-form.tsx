"use client";

import { useState } from "react";
import { toast } from "sonner";
import { redeemInviteCode } from "@/app/_early-access/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { MyLabels } from "./labels";
import { useEarlyAccessAction } from "./use-early-access-action";

// Resgate de código de convite. Código inválido, vencido, esgotado e de
// formato errado dão a mesma mensagem (quem vê não distingue um do outro).
export function RedeemCodeForm({ labels }: { labels: MyLabels }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { pending, run } = useEarlyAccessAction(labels.failed);

  return (
    <form
      className="flex flex-col gap-2 sm:flex-row sm:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        if (!code.trim()) return;
        setError(null);
        run(
          () => redeemInviteCode({ code }),
          () => {
            setCode("");
            toast.success(labels.redeemed);
          },
          (errorCode) => {
            if (errorCode === "INVALID_CODE") setError(labels.invalidCode);
            else if (errorCode === "RATE_LIMITED") setError(labels.rateLimited);
            else return false;
            return true;
          },
        );
      }}
    >
      <div className="flex flex-1 flex-col gap-1.5">
        <Label htmlFor="redeem-code">{labels.redeemLabel}</Label>
        <Input
          id="redeem-code"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={64}
          aria-invalid={error ? true : undefined}
          aria-describedby="redeem-code-hint"
        />
        <p
          id="redeem-code-hint"
          className={
            error ? "text-sm text-destructive" : "text-sm text-muted-foreground"
          }
          role={error ? "alert" : undefined}
        >
          {error ?? labels.redeemHint}
        </p>
      </div>
      <Button type="submit" disabled={pending || !code.trim()}>
        {labels.redeemButton}
      </Button>
    </form>
  );
}
