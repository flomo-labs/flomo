"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/date-field";
import { FieldError } from "@/components/ui/field-error";
import { MIN_BIRTH_DATE } from "@/contracts/activity-privacy";
import { saveBirthDateAction } from "./actions";

export type BirthDateLabels = {
  label: string;
  calendar: string;
  submit: string;
  saving: string;
  saved: string;
  errorFuture: string;
  errorInvalid: string;
};

// Data de nascimento (Conta): só o dono vê. Sem `FormField`, porque o
// `DateField` tem marcação própria e leva o rótulo em `aria-label`.
export function BirthDateForm({
  defaultValue,
  today,
  labels,
}: {
  defaultValue: string | null;
  today: string;
  labels: BirthDateLabels;
}) {
  const [state, formAction, pending] = useActionState(saveBirthDateAction, {});
  useEffect(() => {
    if (state.saved) toast.success(labels.saved, { id: "nascimento-salvo" });
  }, [state, labels.saved]);
  const [value, setValue] = useState(defaultValue ?? "");
  const [saved, setSaved] = useState(defaultValue ?? "");
  const [shownState, setShownState] = useState(state);
  if (state !== shownState) {
    setShownState(state);
    if (state.saved) setSaved(value);
  }
  const errorText =
    state.error?.code === "BIRTH_DATE_IN_FUTURE"
      ? labels.errorFuture
      : state.error
        ? labels.errorInvalid
        : undefined;

  return (
    <form action={formAction} className="flex w-full flex-col gap-3">
      <DateField
        value={value}
        onChange={setValue}
        min={MIN_BIRTH_DATE}
        max={today}
        aria-label={labels.label}
        calendarLabel={labels.calendar}
      />
      <input type="hidden" name="birthDate" value={value} />
      <FieldError id="nascimento-erro">{errorText}</FieldError>
      <Button type="submit" disabled={pending || value === saved}>
        {pending ? labels.saving : labels.submit}
      </Button>
    </form>
  );
}
