"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

// Diálogo curto do "Ano exato…" do painel de filtros: um campo de 4 dígitos.
// Vale ao completar o 4º dígito ou ao confirmar/fechar, só entre `minYear` e
// `maxYear`; apagar o campo tira o filtro. `year` é o ano atual da URL.
export function YearExactDialog({
  open,
  onOpenChange,
  year,
  minYear,
  maxYear,
  title,
  description,
  fieldLabel,
  invalidLabel,
  confirmLabel,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  year: number | null;
  minYear: number;
  maxYear: number;
  title: string;
  description: string;
  fieldLabel: string;
  invalidLabel: string;
  confirmLabel: string;
  // Ano válido, ou null para tirar o filtro.
  onChange: (year: number | null) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* O campo reinicia a cada abertura com o ano atual. */}
        {open ? (
          <YearExactForm
            year={year}
            minYear={minYear}
            maxYear={maxYear}
            title={title}
            description={description}
            fieldLabel={fieldLabel}
            invalidLabel={invalidLabel}
            confirmLabel={confirmLabel}
            onChange={onChange}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function YearExactForm({
  year,
  minYear,
  maxYear,
  title,
  description,
  fieldLabel,
  invalidLabel,
  confirmLabel,
  onChange,
  onDone,
}: {
  year: number | null;
  minYear: number;
  maxYear: number;
  title: string;
  description: string;
  fieldLabel: string;
  invalidLabel: string;
  confirmLabel: string;
  onChange: (year: number | null) => void;
  onDone: () => void;
}) {
  const [draft, setDraft] = useState(year ? String(year) : "");
  const inRange = (text: string) =>
    /^\d{4}$/.test(text) && Number(text) >= minYear && Number(text) <= maxYear;
  const invalid = draft.length === 4 && !inRange(draft);

  // Aplica o que vale (4 dígitos no intervalo, ou campo vazio) e fecha.
  function commit(text: string) {
    if (text === "") {
      if (year !== null) onChange(null);
      onDone();
    } else if (inRange(text)) {
      if (Number(text) !== year) onChange(Number(text));
      onDone();
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            commit(draft);
          }}
        >
          <Input
            type="text"
            inputMode="numeric"
            maxLength={4}
            autoComplete="off"
            autoFocus
            aria-label={fieldLabel}
            aria-invalid={invalid || undefined}
            placeholder={fieldLabel}
            value={draft}
            onChange={(event) => {
              const text = event.target.value.replace(/\D/g, "");
              setDraft(text);
              if (text.length === 4) commit(text);
            }}
          />
          {invalid ? (
            <p role="alert" className="text-xs text-destructive">
              {invalidLabel}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="w-full">
            {confirmLabel}
          </Button>
        </form>
      </DialogBody>
    </>
  );
}
