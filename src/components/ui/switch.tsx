"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "cn";

// Interruptor liga/desliga (#721). Faixa de 50 × 30 e alvo de toque de 44px
// (área invisível acima e abaixo); cores pelos tokens: ligado `primary`,
// desligado `switch-off`, botão branco nos dois estados. O alto contraste põe o
// contorno (`globals.css`).
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "relative inline-flex h-7.5 w-12.5 shrink-0 items-center rounded-full bg-switch-off p-0.5 transition-colors outline-none after:absolute after:inset-x-0 after:-inset-y-1.75 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 data-checked:bg-primary",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="block size-6.5 rounded-full bg-primary-foreground shadow-elevation-1 transition-transform data-checked:translate-x-5"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
