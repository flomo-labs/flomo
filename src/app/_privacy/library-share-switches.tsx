"use client";

import {
  LIBRARY_SHARE_KEYS,
  type EffectiveLibrarySharing,
  type LibraryShareKey,
} from "@/contracts/library-privacy";
import { setLibraryShareAction } from "./actions";
import { BirthDateReminder } from "./birth-date-reminder";
import { ShareSwitches } from "./share-switches";

export type LibraryShareLabels = {
  options: Record<LibraryShareKey, { label: string; hint: string }>;
  reminder: string;
  reminderLink: string;
  failed: string;
};

// Interruptores da biblioteca no perfil (#760): `ShareSwitches` com o
// lembrete da data de nascimento.
export function LibraryShareSwitches({
  defaults,
  hasBirthDate,
  accountHref,
  labels,
}: {
  defaults: EffectiveLibrarySharing;
  hasBirthDate: boolean;
  accountHref: string;
  labels: LibraryShareLabels;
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
        idPrefix="biblioteca"
        options={LIBRARY_SHARE_KEYS.map((key) => ({
          key,
          label: labels.options[key].label,
          hint: labels.options[key].hint,
        }))}
        defaults={defaults}
        save={(key, value) =>
          setLibraryShareAction(key as LibraryShareKey, value)
        }
        failed={labels.failed}
      />
    </div>
  );
}
