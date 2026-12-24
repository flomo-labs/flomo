"use client";

import {
  EMAIL_PREFERENCE_KEYS,
  type EmailPreferenceKey,
  type EmailPreferences,
} from "@/contracts/email-preference";
import { ShareSwitches } from "../_privacy/share-switches";
import { setEmailPreferenceAction } from "./preferences-actions";

export type EmailPreferenceLabels = {
  options: Record<EmailPreferenceKey, { label: string; hint: string }>;
  failed: string;
};

export function EmailPreferenceSwitches({
  defaults,
  labels,
}: {
  defaults: EmailPreferences;
  labels: EmailPreferenceLabels;
}) {
  return (
    <ShareSwitches
      idPrefix="email"
      options={EMAIL_PREFERENCE_KEYS.map((key) => ({
        key,
        label: labels.options[key].label,
        hint: labels.options[key].hint,
      }))}
      defaults={defaults}
      save={(key, value) => setEmailPreferenceAction(key, value)}
      failed={labels.failed}
    />
  );
}
