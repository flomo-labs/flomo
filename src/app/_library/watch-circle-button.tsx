import type { ComponentProps } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

// Botão redondo de "assistido" (#883), o mesmo na tela do episódio
// (`WatchControl`) e na lista Seguintes (`QuickMark`), para a aparência não
// divergir:
// - não visto: círculo neutro com o check, que diz o que o toque faz;
// - ocupado (`busy`): círculo verde com spinner;
// - visto (`watched`): círculo verde (`success`) com check.
export function WatchCircleButton({
  label,
  watched = false,
  busy = false,
  animateCheck = false,
  size = "icon-lg",
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "children" | "variant" | "size"> & {
  // Nome acessível e título do botão.
  label: string;
  watched?: boolean;
  busy?: boolean;
  // Anima o check de "visto" ao aparecer.
  animateCheck?: boolean;
  // `icon` (36px) na linha de episódio e `icon-lg` (40px) na fila. No toque,
  // os dois têm 44px.
  size?: "icon" | "icon-lg";
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      aria-label={label}
      aria-busy={busy || undefined}
      title={label}
      className={cn(
        "rounded-full",
        (watched || busy) &&
          "bg-success! text-success-foreground! hover:bg-success/85!",
        className,
      )}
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
        <Icon name="check" aria-hidden className="size-5" />
      )}
    </Button>
  );
}
