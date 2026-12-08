import Link from "next/link";
import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Link de texto (#553). Dois estilos, nenhum usa sublinhado só no hover (parecia
// elemento sem estilo):
// - `inline`: dentro de texto corrido (termos, e-mail de contato). Cor de
//   destaque e sublinhado fino sempre visível, que engrossa no hover.
// - `standalone`: link solto (contagens, rodapé). Sem sublinhado; no hover
//   ganha fundo suave e o texto vai para a cor principal. O padding negativo
//   compensa o espaço do fundo, para o texto não sair do lugar.
export const textLinkVariants = cva(
  "rounded-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
  {
    variants: {
      variant: {
        inline:
          "text-accent-text underline decoration-1 underline-offset-4 hover:decoration-2",
        standalone:
          "-mx-1 px-1 py-0.5 transition-colors hover:bg-muted hover:text-foreground",
      },
      // `neutral`: cor secundária em vez do destaque (ex.: termos no rodapé da
      // landing); o sublinhado continua e o texto vai ao primário no hover.
      // O `!` vence a cor de `inline` (o `cn` do projeto não resolve conflitos).
      tone: {
        accent: "",
        neutral:
          "text-muted-foreground! decoration-muted-foreground/50 hover:text-foreground!",
      },
    },
    defaultVariants: { variant: "inline", tone: "accent" },
  },
);

export function TextLink({
  variant,
  className,
  ...props
}: ComponentProps<typeof Link> & VariantProps<typeof textLinkVariants>) {
  return (
    <Link className={cn(textLinkVariants({ variant }), className)} {...props} />
  );
}
