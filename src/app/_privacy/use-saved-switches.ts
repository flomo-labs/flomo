"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

// Interruptores salvos na hora da mudança: a tela muda já; se o servidor
// recusar, volta ao valor anterior e avisa.
export function useSavedSwitches({
  defaults,
  save,
  failed,
  idPrefix,
}: {
  defaults: Record<string, boolean>;
  save: (key: string, value: boolean) => Promise<{ ok: boolean }>;
  failed: string;
  idPrefix: string;
}) {
  const [values, setValues] = useState(defaults);
  const [, startTransition] = useTransition();

  function change(key: string, value: boolean) {
    const before = values[key];
    setValues((s) => ({ ...s, [key]: value }));
    startTransition(async () => {
      const result = await save(key, value);
      if (!result.ok) {
        setValues((s) => ({ ...s, [key]: before }));
        toast.error(failed, { id: `${idPrefix}-erro` });
      }
    });
  }

  return { values, change };
}
