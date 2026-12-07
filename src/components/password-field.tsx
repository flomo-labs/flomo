import type { ComponentProps, ReactNode } from "react";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";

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
}: Omit<ComponentProps<typeof Input>, "type" | "id"> & {
  id: string;
  label: string;
  hint?: string;
  error?: ReactNode;
}) {
  return (
    <FormField id={id} label={label} hint={hint} error={error}>
      {(control) => (
        <Input
          type="password"
          autoComplete={autoComplete}
          {...props}
          {...control}
        />
      )}
    </FormField>
  );
}
