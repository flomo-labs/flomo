import type { ComponentProps } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

// Botão redondo de "assistido" (#883), o mesmo na tela do episódio
// (`WatchControl`) e na lista Seguintes (`QuickMark`), para a aparência não
// divergir:
// - não visto: círculo vazio com um check cinza bem fraco, só decorativo (dica
//   do que o toque faz; o nome acessível já descreve a ação);
// - ocupado (`busy`): círculo cheio com spinner;
// - visto (`watched`): círculo cheio com check forte.
export function WatchCircleButton({
  label,
  watched = false,
  busy = false,
  animateCheck = false,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "children" | "variant" | "size"> & {
  // Nome acessível e título do botão.
  label: string;
  watched?: boolean;
  busy?: boolean;
  // Anima o check de "visto" ao aparecer.
  animateCheck?: boolean;
}) {
  return (
    <Button
      type="button"
      variant={watched || busy ? "default" : "outline"}
      size="icon-touch"
      aria-label={label}
      aria-busy={busy || undefined}
      title={label}
      className={cn("rounded-full", className)}
      {...props}
    >
      {busy ? (
        <Spinner className="size-5" />
      ) : watched ? (
        <Icon
          name="check"
          filled
          className={cn("size-5", animateCheck && "animate-confirm")}
        />
      ) : (
        <Icon
          name="check"
          aria-hidden
          className="size-5 text-muted-foreground/30"
        />
      )}
    </Button>
  );
}
