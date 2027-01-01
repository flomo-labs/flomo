import Link from "next/link";
import { cn } from "@/lib/utils";
import type { FollowingRow } from "./following-list";

// O alvo de toque de um item da fila, esticado sobre a linha ou o destaque (os
// controles ficam por cima, com `z-10`), sem destaque no hover. No celular leva
// à tela do episódio (ou à do título, no filme), que já é uma tela cheia com o
// frame; no desktop abre a folha do item (#653). Só CSS decide celular ou
// desktop.
export function QueueTapTargets({
  row,
  onOpen,
  className,
}: {
  row: FollowingRow;
  onOpen: () => void;
  className?: string;
}) {
  const label = [row.title, row.position].filter(Boolean).join(" ");
  return (
    <>
      <Link
        href={row.episodeHref ?? row.href}
        prefetch={false}
        aria-label={label}
        className={cn("absolute inset-0 md:hidden", className)}
      />
      <button
        type="button"
        aria-label={label}
        onClick={onOpen}
        className={cn(
          "absolute inset-0 cursor-pointer outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset max-md:hidden",
          className,
        )}
      />
    </>
  );
}
