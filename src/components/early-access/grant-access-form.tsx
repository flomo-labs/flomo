"use client";

import { useState } from "react";
import { toast } from "sonner";
import { grantAccess } from "@/app/_early-access/actions";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { AdminLabels } from "./labels";
import { useEarlyAccessAction } from "./use-early-access-action";

// Campo único: com "@" no meio é e-mail; senão é nome de usuário (um "@" no
// começo é ignorado).
function toGrantInput(raw: string) {
  const value = raw.trim();
  const at = value.indexOf("@");
  return at > 0 ? { email: value } : { handle: value.replace(/^@/, "") };
}

export function GrantAccessForm({ labels }: { labels: AdminLabels }) {
  const [value, setValue] = useState("");
  const { pending, run } = useEarlyAccessAction(labels.failed);

  return (
    <form
      className="flex flex-col gap-2 sm:flex-row sm:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        if (!value.trim()) return;
        run(
          () => grantAccess(toGrantInput(value)),
          () => {
            setValue("");
            toast.success(labels.granted);
          },
          (code) => {
            if (code === "NOT_FOUND") toast.error(labels.grantNotFound);
            else if (code === "INVALID_INPUT") toast.error(labels.grantInvalid);
            else return false;
            return true;
          },
        );
      }}
    >
      <FormField id="grant-target" label={labels.grantLabel} className="flex-1">
        {(control) => (
          <Input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={labels.grantPlaceholder}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            {...control}
          />
        )}
      </FormField>
      <Button type="submit" size="lg" disabled={pending || !value.trim()}>
        {labels.grantButton}
      </Button>
    </form>
  );
}
