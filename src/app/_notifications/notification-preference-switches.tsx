"use client";

import {
  OPTIONAL_NOTIFICATION_TYPES,
  type NotificationPreferences,
} from "@/contracts/notification";
import { ShareSwitches } from "../_privacy/share-switches";
import { setNotificationPreferenceAction } from "./preferences-actions";

export type NotificationPreferenceLabels = {
  options: Record<
    (typeof OPTIONAL_NOTIFICATION_TYPES)[number],
    { label: string; hint: string }
  >;
  failed: string;
};

// Um interruptor por tipo opcional (`ShareSwitches`), salvo na hora.
export function NotificationPreferenceSwitches({
  defaults,
  labels,
}: {
  defaults: NotificationPreferences;
  labels: NotificationPreferenceLabels;
}) {
  return (
    <ShareSwitches
      idPrefix="notificacao"
      options={OPTIONAL_NOTIFICATION_TYPES.map((key) => ({
        key,
        label: labels.options[key].label,
        hint: labels.options[key].hint,
      }))}
      defaults={defaults}
      save={(key, value) => setNotificationPreferenceAction(key, value)}
      failed={labels.failed}
    />
  );
}
