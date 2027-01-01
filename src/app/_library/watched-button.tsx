import type { ComponentProps } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

// Botão de "assistido" (#883), o mesmo na tela do episódio (`WatchControl`) e
// na lista Seguintes (`QuickMark`), para a aparência não divergir. Os três
// estados têm a mesma largura, para a linha não se mexer:
// - não assistido: pílula neutra escrita "Marcar", como a da temporada;
// - ocupado (`busy`): verde com spinner;
// - assistido (`watched`): verde (`success`) com check.
export function WatchedButton({
  label,
  watched = false,
  busy = false,
  animateCheck = false,
  size = "lg",
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "children" | "variant" | "size"> & {
  // Nome acessível e título do botão.
  label: string;
  watched?: boolean;
  busy?: boolean;
  // Anima o check de "visto" ao aparecer.
  animateCheck?: boolean;
  // `default` (36px) na linha de episódio e `lg` (40px) na fila. No toque, os
  // dois têm 44px.
  size?: "default" | "lg";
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
        "w-20 rounded-full px-0",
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
        "Marcar"
      )}
    </Button>
  );
}
