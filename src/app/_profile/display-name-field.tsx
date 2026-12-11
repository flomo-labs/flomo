"use client";

import { useState } from "react";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";

// Nome de exibição no primeiro acesso (segundo passo de /cadastro). Controlado:
// o React limpa o formulário ao fim da ação.
export function DisplayNameField({
  defaultValue,
  label,
  hint,
}: {
  defaultValue: string;
  label: string;
  hint: string;
}) {
  const [value, setValue] = useState(defaultValue);
  return (
    <FormField id="displayName" label={label} hint={hint}>
      {(control) => (
        <Input
          name="displayName"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          autoComplete="name"
          {...control}
        />
      )}
    </FormField>
  );
}
