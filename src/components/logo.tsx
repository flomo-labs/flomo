import { cn } from "@/lib/utils";

// Nome da marca: Archivo Expanded ExtraBold (peso 800, largura 125%), "Flomo"
// com F maiúsculo e espaçamento padrão da fonte (decisão #556). É o único
// lugar que escreve o nome como logo; o texto do app segue em Inter.
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "font-brand text-lg font-extrabold font-stretch-expanded",
        className,
      )}
    >
      Flomo
    </span>
  );
}
