"use client";

import { SettingsSection } from "@/components/settings-section";
import { useState } from "react";
import {
  OPTIONAL_NOTIFICATION_TYPES,
  type NotificationPreferences,
} from "@/contracts/notification";
import type { EmailPreferences } from "@/contracts/email-preference";
import { ListSection } from "@/components/list-section";
import { SegmentedControl } from "@/components/segmented-control";
import { DisclosureItem } from "@/components/ui/disclosure-item";
import { ListGroup } from "@/components/ui/list-group";
import { ListRow } from "@/components/ui/list-row";
import { Switch } from "@/components/ui/switch";
import { setEmailPreferenceAction } from "../_email/preferences-actions";
import { useSavedSwitches } from "../_privacy/use-saved-switches";
import { setNotificationPreferenceAction } from "./preferences-actions";

type RowKey = (typeof OPTIONAL_NOTIFICATION_TYPES)[number] | "announcements";
type Channel = "app" | "email";

// Avisos que não se desligam. `email`: também chegam por e-mail (#828).
export type FixedNotice = {
  key: string;
  label: string;
  hints: string[];
  email: boolean;
};

export type NotificationChannelLabels = {
  app: string;
  email: string;
  channels: string;
  optionalTitle: string;
  // Nota sob a lista que se liga e desliga.
  saved: string;
  fixedTitle: string;
  // Ao abrir uma linha fixa: por onde o aviso chega.
  arrivesApp: string;
  arrivesBoth: string;
  // `hint` só onde acrescenta ao título, por canal.
  options: Record<RowKey, { label: string; app?: string; email?: string }>;
  unavailable: string;
  failed: string;
};

// Um canal por vez ("No app" ou "Por e-mail"): em cima o que a pessoa escolhe,
// embaixo o que é sempre ativo. `email` nulo: a conta não recebe os e-mails que
// se desligam (#829).
export function NotificationChannelSwitches({
  app,
  email,
  fixed,
  labels,
  title,
}: {
  title: string;
  app: NotificationPreferences;
  email: EmailPreferences | null;
  fixed: FixedNotice[];
  labels: NotificationChannelLabels;
}) {
  const [channel, setChannel] = useState<Channel>("app");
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

  const state = channel === "app" ? inApp : byEmail;
  const keys: RowKey[] =
    channel === "app"
      ? [...OPTIONAL_NOTIFICATION_TYPES]
      : ["follow_request", ...(email ? ["announcements" as const] : [])];
  const always =
    channel === "app" ? fixed : fixed.filter((notice) => notice.email);

  return (
    <div className="flex flex-col gap-4">
      <SettingsSection
        title={title}
        titleOnlyOnDesktop
        className="max-md:bg-transparent max-md:p-0 max-md:shadow-none"
      >
        <div className="md:max-w-sm">
          <SegmentedControl
            fill
            value={channel}
            onChange={setChannel}
            ariaLabel={labels.channels}
            options={[
              { value: "app", label: labels.app },
              { value: "email", label: labels.email },
            ]}
          />
        </div>
      </SettingsSection>
      <ListSection title={labels.optionalTitle} footnote={labels.saved}>
        <ListGroup render={<ul />}>
          {keys.map((key) => {
            const option = labels.options[key];
            const available = channel === "app" || email !== null;
            return (
              <li key={`${channel}-${key}`}>
                <ListRow
                  title={option.label}
                  titleClassName="whitespace-normal"
                  description={option[channel]}
                  trailing={
                    available ? (
                      <Switch
                        aria-label={`${option.label}, ${labels[channel]}`}
                        checked={state.values[key]}
                        onCheckedChange={(checked) =>
                          state.change(key, checked)
                        }
                      />
                    ) : (
                      labels.unavailable
                    )
                  }
                />
              </li>
            );
          })}
        </ListGroup>
      </ListSection>
      <ListSection title={labels.fixedTitle}>
        <ListGroup>
          {always.map((notice) => (
            <DisclosureItem key={notice.key} title={notice.label}>
              {notice.hints.map((hint) => (
                <p key={hint}>{hint}</p>
              ))}
              <p>{notice.email ? labels.arrivesBoth : labels.arrivesApp}</p>
            </DisclosureItem>
          ))}
        </ListGroup>
      </ListSection>
    </div>
  );
}
