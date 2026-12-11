import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "cn";

// Aparência única dos campos de formulário, igual à do campo de data
// (`DateField`): pílula, sem borda, fundo `field-fill`, 44px. A busca
// (`variant="search"`) mantém a aparência própria.
const VARIANTS = {
  form: "h-control-lg pointer-coarse:h-touch rounded-full border-transparent bg-field-fill px-4 text-base",
  search:
    "h-control pointer-coarse:h-touch rounded-field border-transparent bg-field-fill px-2.5 py-1 text-base md:text-sm",
} as const;

function Input({
  className,
  type,
  variant = "form",
  ...props
}: React.ComponentProps<"input"> & { variant?: keyof typeof VARIANTS }) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "w-full min-w-0 border transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}

export { Input };
