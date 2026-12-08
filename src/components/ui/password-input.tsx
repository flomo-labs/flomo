"use client";

import * as React from "react";
import { Icon } from "@/components/icon";
import { Input } from "@/components/ui/input";

// Campo de senha com botão para mostrar ou ocultar o que foi digitado, dentro
// do campo, à direita. O botão é um `button` de verdade (teclado e leitor de
// tela): `aria-pressed` e o rótulo trocam com o estado. Fora do campo na ordem
// de tabulação só depois dele, e nunca envia o formulário. Em todo o resto
// age como o `Input`.
export function PasswordInput({
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type">) {
  const [visible, setVisible] = React.useState(false);
  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={["pr-11 pointer-coarse:pr-12", className]
          .filter(Boolean)
          .join(" ")}
      />
      <button
        type="button"
        aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-field text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:w-11"
      >
        <Icon name={visible ? "eyeOff" : "eye"} className="size-5" />
      </button>
    </div>
  );
}
