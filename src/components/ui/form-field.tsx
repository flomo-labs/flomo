import type { ReactNode } from "react";
import { cn } from "cn";
import { FieldError } from "@/components/ui/field-error";
import { Label } from "@/components/ui/label";

// Propriedades que o campo (Input, Textarea, Select...) recebe do FormField.
export type FormFieldControl = {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
};

// Rótulo + campo + ajuda opcional + erro opcional, com o espaçamento e a
// ligação de acessibilidade num lugar só: o rótulo aponta para o campo (`id`),
// a ajuda e o erro entram no `aria-describedby` e o erro marca o campo com
// `aria-invalid`. O campo vem como função para receber essas propriedades:
//   <FormField id="email" label="E-mail" error={erro}>
//     {(control) => <Input {...control} name="email" />}
//   </FormField>
export function FormField({
  id,
  label,
  hint,
  error,
  invalid,
  labelHidden,
  describedBy: extraDescribedBy,
  className,
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  // Marca o campo como inválido sem mostrar mensagem aqui (erro mostrado fora).
  invalid?: boolean;
  // Rótulo só para leitor de tela (a tela já mostra o texto de outro jeito).
  labelHidden?: boolean;
  // Ids de outros textos que descrevem o campo (ex.: ajuda mostrada acima).
  describedBy?: string;
  className?: string;
  children: (control: FormFieldControl) => ReactNode;
}) {
  const hintId = hint ? `${id}-dica` : undefined;
  const errorId = error ? `${id}-erro` : undefined;
  const describedBy = [errorId, hintId, extraDescribedBy]
    .filter(Boolean)
    .join(" ");
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label
        htmlFor={id}
        className={cn(
          "font-semibold text-muted-foreground",
          labelHidden && "sr-only",
        )}
      >
        {label}
      </Label>
      {children({
        id,
        "aria-describedby": describedBy || undefined,
        "aria-invalid": error || invalid ? true : undefined,
      })}
      {hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
