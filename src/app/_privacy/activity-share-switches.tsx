"use client";

import {
  ACTIVITY_SHARE_KEYS,
  type ActivityShareKey,
  type EffectiveSharing,
} from "@/contracts/activity-privacy";
import { setActivityShareAction } from "./actions";
import { BirthDateReminder } from "./birth-date-reminder";
import { ShareSwitches } from "./share-switches";

export type ActivityShareLabels = {
  options: Record<ActivityShareKey, { label: string; hint: string }>;
  reminder: string;
  reminderLink: string;
  failed: string;
};

// Um interruptor por tipo de atividade (`ShareSwitches`), com o lembrete da
// data de nascimento.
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
  return (
    <div className="flex flex-col gap-4">
      {hasBirthDate ? null : (
        <BirthDateReminder
          text={labels.reminder}
          linkText={labels.reminderLink}
          href={accountHref}
        />
      )}
      <ShareSwitches
        idPrefix="share"
        options={ACTIVITY_SHARE_KEYS.map((key) => ({
          key,
          label: labels.options[key].label,
          hint: labels.options[key].hint,
        }))}
        defaults={defaults}
        save={(key, value) =>
          setActivityShareAction(key as ActivityShareKey, value)
        }
        failed={labels.failed}
      />
    </div>
  );
}
