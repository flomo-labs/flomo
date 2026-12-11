"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/date-field";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { MIN_BIRTH_DATE } from "@/contracts/activity-privacy";
import { saveBirthDateAction, type BirthDateFormState } from "./actions";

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
  action = saveBirthDateAction,
  next,
  before,
  showLabel,
  hint,
}: {
  defaultValue: string | null;
  today: string;
  labels: BirthDateLabels;
  // No primeiro acesso a ação é `completeSetup`: exige a data, salva o nome
  // de exibição e segue para `next`.
  action?: (
    state: BirthDateFormState,
    formData: FormData,
  ) => Promise<BirthDateFormState>;
  next?: string;
  // Campos que vêm antes da data (primeiro acesso: nome de exibição).
  before?: ReactNode;
  // Rótulo visível acima do campo e ajuda abaixo (primeiro acesso).
  showLabel?: boolean;
  hint?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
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
    <form action={formAction} className="flex w-full flex-col gap-5">
      {before}
      <div className="flex flex-col gap-2">
        {showLabel ? <Label>{labels.label}</Label> : null}
        <DateField
          value={value}
          onChange={setValue}
          min={MIN_BIRTH_DATE}
          max={today}
          aria-label={labels.label}
          calendarLabel={labels.calendar}
        />
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <input type="hidden" name="birthDate" value={value} />
      {next !== undefined && <input type="hidden" name="next" value={next} />}
      <FieldError id="nascimento-erro">{errorText}</FieldError>
      <Button
        type="submit"
        size="lg"
        disabled={pending || value === "" || value === saved}
      >
        {pending ? labels.saving : labels.submit}
      </Button>
    </form>
  );
}
