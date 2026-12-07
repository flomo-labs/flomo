import type { ComponentProps } from "react";
import { cn } from "cn";

// Mensagem de erro de campo ou de formulário. `role="alert"` faz o leitor de
// tela anunciar quando aparece; sem `children` não desenha nada. Dentro do
// `FormField` ela é ligada ao campo por `aria-describedby`.
export function FieldError({
  className,
  children,
  ...props
}: ComponentProps<"p">) {
  if (!children) return null;
  return (
    <p
      role="alert"
      data-slot="field-error"
      className={cn("text-sm text-destructive", className)}
      {...props}
    >
      {children}
    </p>
  );
}
