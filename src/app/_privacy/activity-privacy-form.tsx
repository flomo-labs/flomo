"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DateField } from "@/components/date-field";
import { FieldError } from "@/components/ui/field-error";
import { Label } from "@/components/ui/label";
import {
  ACTIVITY_SHARE_KEYS,
  MIN_BIRTH_DATE,
  type ActivityShareKey,
  type EffectiveSharing,
} from "@/contracts/activity-privacy";
import { isAdult } from "@/domain/privacy/activity-sharing";
import { saveActivityPrivacyAction } from "./actions";

export type ActivityPrivacyLabels = {
  birthDate: string;
  birthDateHint: string;
  birthDateCalendar: string;
  reminder: string;
  options: Record<ActivityShareKey, { label: string; hint: string }>;
  submit: string;
  saving: string;
  saved: string;
  errorFuture: string;
  errorInvalid: string;
};

type Props = {
  defaults: { birthDate: string | null; sharing: EffectiveSharing };
  today: string;
  labels: ActivityPrivacyLabels;
};

// Data de nascimento e os quatro interruptores do que é compartilhado com
// quem segue. Enquanto a pessoa não mexe nos interruptores, informar a data
// já mostra o padrão da idade (ligado a partir dos 18 anos).
export function ActivityPrivacyForm({ defaults, today, labels }: Props) {
  const [state, formAction, pending] = useActionState(
    saveActivityPrivacyAction,
    {},
  );
  useEffect(() => {
    if (state.saved) toast.success(labels.saved, { id: "atividade-salva" });
  }, [state, labels.saved]);

  const [birthDate, setBirthDate] = useState(defaults.birthDate ?? "");
  const [sharing, setSharing] = useState(defaults.sharing);
  const [touched, setTouched] = useState(false);
  const [saved, setSaved] = useState({
    birthDate: defaults.birthDate ?? "",
    sharing: defaults.sharing,
  });
  const [shownState, setShownState] = useState(state);
  if (state !== shownState) {
    setShownState(state);
    if (state.saved) setSaved({ birthDate, sharing });
  }

  function changeBirthDate(value: string) {
    setBirthDate(value);
    if (!touched) {
      const adult = isAdult(value || null, today);
      setSharing({
        watched: adult,
        ratings: adult,
        likes: adult,
        comments: adult,
      });
    }
  }

  const changed =
    birthDate !== saved.birthDate ||
    ACTIVITY_SHARE_KEYS.some((k) => sharing[k] !== saved.sharing[k]);
  const errorId = "atividade-erro";
  const errorText =
    state.error?.code === "BIRTH_DATE_IN_FUTURE"
      ? labels.errorFuture
      : state.error
        ? labels.errorInvalid
        : undefined;

  return (
    <form action={formAction} className="flex w-full flex-col gap-4">
      {birthDate === "" ? (
        <p className="rounded-xl bg-muted p-3 text-sm">{labels.reminder}</p>
      ) : null}
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">{labels.birthDate}</p>
        <DateField
          value={birthDate}
          onChange={changeBirthDate}
          min={MIN_BIRTH_DATE}
          max={today}
          aria-label={labels.birthDate}
          calendarLabel={labels.birthDateCalendar}
        />
        <input type="hidden" name="birthDate" value={birthDate} />
        <p className="text-xs text-muted-foreground">{labels.birthDateHint}</p>
      </div>
      <div className="flex flex-col gap-3">
        {ACTIVITY_SHARE_KEYS.map((key) => (
          <div key={key} className="flex flex-col gap-1">
            <Label className="gap-2 font-normal">
              <Checkbox
                name={key}
                checked={sharing[key]}
                onCheckedChange={(checked) => {
                  setTouched(true);
                  setSharing((s) => ({ ...s, [key]: checked }));
                }}
              />
              {labels.options[key].label}
            </Label>
            <p className="pl-7 text-xs text-muted-foreground">
              {labels.options[key].hint}
            </p>
          </div>
        ))}
      </div>
      <FieldError id={errorId}>{errorText}</FieldError>
      <Button type="submit" disabled={pending || !changed}>
        {pending ? labels.saving : labels.submit}
      </Button>
    </form>
  );
}
