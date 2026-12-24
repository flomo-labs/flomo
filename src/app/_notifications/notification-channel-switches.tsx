"use client";

import {
  OPTIONAL_NOTIFICATION_TYPES,
  type NotificationPreferences,
} from "@/contracts/notification";
import type { EmailPreferences } from "@/contracts/email-preference";
import {
  ChannelCellText,
  ChannelSettingsRows,
} from "@/components/settings/channel-settings-rows";
import { Switch } from "@/components/ui/switch";
import { setEmailPreferenceAction } from "../_email/preferences-actions";
import { useSavedSwitches } from "../_privacy/use-saved-switches";
import { setNotificationPreferenceAction } from "./preferences-actions";

type RowKey = (typeof OPTIONAL_NOTIFICATION_TYPES)[number] | "announcements";

export type NotificationChannelLabels = {
  app: string;
  email: string;
  options: Record<RowKey, { label: string; hint: string }>;
  // Para o leitor de tela, onde a célula é só um traço.
  appOnly: string;
  emailOnly: string;
  unavailable: string;
  failed: string;
};

// Uma linha por assunto, com um interruptor por canal que ele tem. `email`
// nulo: a conta não recebe os e-mails que se desligam (#829).
export function NotificationChannelSwitches({
  app,
  email,
  labels,
}: {
  app: NotificationPreferences;
  email: EmailPreferences | null;
  labels: NotificationChannelLabels;
}) {
  const inApp = useSavedSwitches({
    idPrefix: "notificacao",
    defaults: app,
    save: setNotificationPreferenceAction,
    failed: labels.failed,
  });
  const byEmail = useSavedSwitches({
    idPrefix: "email",
    defaults: email ?? {},
    save: setEmailPreferenceAction,
    failed: labels.failed,
  });

  function toggle(
    state: typeof inApp,
    key: string,
    label: string,
    channel: string,
  ) {
    return (
      <Switch
        aria-label={`${label}, ${channel}`}
        checked={state.values[key]}
        onCheckedChange={(checked) => state.change(key, checked)}
      />
    );
  }

  const dash = (spoken: string) => <ChannelCellText text="—" spoken={spoken} />;

  const rows = OPTIONAL_NOTIFICATION_TYPES.map((key) => {
    const { label, hint } = labels.options[key];
    let emailCell = dash(labels.appOnly);
    if (key === "follow_request") {
      emailCell = email
        ? toggle(byEmail, key, label, labels.email)
        : dash(labels.unavailable);
    }
    return {
      key: key as RowKey,
      label,
      hint,
      cells: [toggle(inApp, key, label, labels.app), emailCell],
    };
  });
  if (email) {
    const { label, hint } = labels.options.announcements;
    rows.push({
      key: "announcements",
      label,
      hint,
      cells: [
        dash(labels.emailOnly),
        toggle(byEmail, "announcements", label, labels.email),
      ],
    });
  }

  return (
    <ChannelSettingsRows columns={[labels.app, labels.email]} rows={rows} />
  );
}
