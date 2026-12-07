import { cn } from "cn";

// Linhas de um grupo dentro de `SettingsSection` (#572). O cartão é só o da
// seção: as linhas não têm fundo nem sombra, separadas por divisor fino
// (cartão não entra em cartão). Não usa `ListGroup` porque ele já é um cartão.
export function SettingsRows({
  className,
  ...props
}: React.ComponentProps<"ul">) {
  return (
    <ul
      className={cn("flex flex-col divide-y divide-border", className)}
      {...props}
    />
  );
}

// Alvo de toque de 44px no celular (`min-h-touch`); itens quebram linha em
// telas estreitas.
export function SettingsRow({
  className,
  ...props
}: React.ComponentProps<"li">) {
  return (
    <li
      className={cn(
        "flex min-h-touch flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0",
        className,
      )}
      {...props}
    />
  );
}
