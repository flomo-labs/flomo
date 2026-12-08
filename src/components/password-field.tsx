import type { ComponentProps, ReactNode } from "react";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";

// Campo de senha com rótulo (e dica e erro opcionais). Usado nas telas e
// diálogos de senha; o "autoComplete" diz ao navegador se é a senha atual ou
// nova.
export function PasswordField({
  id,
  label,
  hint,
  error,
  autoComplete = "new-password",
  ...props
}: Omit<ComponentProps<typeof PasswordInput>, "type" | "id"> & {
  id: string;
  label: string;
  hint?: string;
  error?: ReactNode;
}) {
  return (
    <FormField id={id} label={label} hint={hint} error={error}>
      {(control) => (
        <PasswordInput autoComplete={autoComplete} {...props} {...control} />
      )}
    </FormField>
  );
}
