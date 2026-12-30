"use client";

import { useState } from "react";
import { toast } from "sonner";
import { redeemInviteCode } from "@/app/_early-access/actions";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { MyLabels } from "./labels";
import { useEarlyAccessAction } from "./use-early-access-action";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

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
            else if (errorCode === "RATE_LIMITED")
              setError(RATE_LIMITED_MESSAGE);
            else return false;
            return true;
          },
        );
      }}
    >
      <FormField
        id="redeem-code"
        label={labels.redeemLabel}
        error={error}
        className="flex-1"
      >
        {(control) => (
          <Input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={64}
            {...control}
          />
        )}
      </FormField>
      <Button type="submit" size="lg" disabled={pending || !code.trim()}>
        {labels.redeemButton}
      </Button>
    </form>
  );
}
