"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export type ShareSwitchOption = { key: string; label: string; hint: string };

// Lista de interruptores de privacidade, cada um salvo na hora da mudança. A
// tela muda já; se o servidor recusar, volta ao valor anterior e avisa. Usada
// pela atividade dos amigos e pela biblioteca no perfil.
export function ShareSwitches({
  options,
  defaults,
  save,
  failed,
  idPrefix,
}: {
  options: ShareSwitchOption[];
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

  return (
    <SettingsRows>
      {options.map(({ key, label, hint }) => (
        <SettingsRow key={key}>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <Label htmlFor={`${idPrefix}-${key}`} className="font-medium">
              {label}
            </Label>
            <p className="text-xs text-muted-foreground">{hint}</p>
          </div>
          <Switch
            id={`${idPrefix}-${key}`}
            checked={values[key]}
            onCheckedChange={(checked) => change(key, checked)}
          />
        </SettingsRow>
      ))}
    </SettingsRows>
  );
}
