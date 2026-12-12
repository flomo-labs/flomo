"use client";

import { useState } from "react";
import { toast } from "sonner";
import { assignModerator } from "@/app/_moderation/roles-actions";
import { useEarlyAccessAction } from "@/components/early-access/use-early-access-action";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { ModeratorLabels } from "./labels";

// Atribui o cargo de moderador por nome de usuário. Quem não existe, já tem
// outro cargo ou é a própria pessoa recebe a mensagem do caso de uso.
export function AssignModeratorForm({ labels }: { labels: ModeratorLabels }) {
  const [value, setValue] = useState("");
  const { pending, run } = useEarlyAccessAction(labels.failed);

  return (
    <form
      className="flex flex-col gap-2 sm:flex-row sm:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        const handle = value.trim().replace(/^@/, "");
        if (!handle) return;
        run(
          () => assignModerator(handle),
          () => {
            setValue("");
            toast.success(labels.assigned);
          },
        );
      }}
    >
      <FormField
        id="moderator-handle"
        label={labels.assignLabel}
        className="flex-1"
      >
        {(control) => (
          <Input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={labels.assignPlaceholder}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            {...control}
          />
        )}
      </FormField>
      <Button type="submit" size="lg" disabled={pending || !value.trim()}>
        {labels.assignButton}
      </Button>
    </form>
  );
}
