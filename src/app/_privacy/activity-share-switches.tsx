"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  ACTIVITY_SHARE_KEYS,
  type ActivityShareKey,
  type EffectiveSharing,
} from "@/contracts/activity-privacy";
import { setActivityShareAction } from "./actions";

export type ActivityShareLabels = {
  options: Record<ActivityShareKey, { label: string; hint: string }>;
  reminder: string;
  reminderLink: string;
  failed: string;
};

// Um interruptor por tipo de atividade, salvo na hora da mudança. A tela muda
// já; se o servidor recusar, volta ao valor anterior e avisa.
export function ActivityShareSwitches({
  defaults,
  hasBirthDate,
  accountHref,
  labels,
}: {
  defaults: EffectiveSharing;
  hasBirthDate: boolean;
  accountHref: string;
  labels: ActivityShareLabels;
}) {
  const [sharing, setSharing] = useState(defaults);
  const [, startTransition] = useTransition();

  function change(key: ActivityShareKey, value: boolean) {
    const before = sharing[key];
    setSharing((s) => ({ ...s, [key]: value }));
    startTransition(async () => {
      const result = await setActivityShareAction(key, value);
      if (!result.ok) {
        setSharing((s) => ({ ...s, [key]: before }));
        toast.error(labels.failed, { id: "atividade-erro" });
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {hasBirthDate ? null : (
        <p className="rounded-xl bg-muted p-3 text-sm">
          {labels.reminder}{" "}
          <Link href={accountHref} className="font-medium underline">
            {labels.reminderLink}
          </Link>
        </p>
      )}
      <SettingsRows>
        {ACTIVITY_SHARE_KEYS.map((key) => (
          <SettingsRow key={key}>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <Label htmlFor={`share-${key}`} className="font-medium">
                {labels.options[key].label}
              </Label>
              <p className="text-xs text-muted-foreground">
                {labels.options[key].hint}
              </p>
            </div>
            <Switch
              id={`share-${key}`}
              checked={sharing[key]}
              onCheckedChange={(checked) => change(key, checked)}
            />
          </SettingsRow>
        ))}
      </SettingsRows>
    </div>
  );
}
