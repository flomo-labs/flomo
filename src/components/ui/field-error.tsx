import type { ComponentProps } from "react";
import { cn } from "cn";
import { Icon } from "@/components/icon";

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
      className={cn(
        "flex items-start gap-1.5 text-sm text-destructive",
        className,
      )}
      {...props}
    >
      {/* O ícone reforça o aviso sem depender só da cor (WCAG 1.4.1). */}
      <Icon
        name="alertCircle"
        filled
        aria-hidden
        className="mt-0.5 size-4 shrink-0"
      />
      <span>{children}</span>
    </p>
  );
}
