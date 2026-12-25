import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

// Tamanhos em passos de `--spacing` (4px na página, proporcional ao quadro no
// story): de número de capa a rótulo do cabeçalho.
const SIZE = {
  mega: 36,
  giant: 16,
  xl: 11,
  lg: 9,
  md: 7.5,
  sm: 6.5,
  xs: 5,
  mini: 3.25,
} as const;

// Largura de uma letra da Archivo Expanded ExtraBold, em parte do tamanho.
const LETTER = 0.8;

// Título ou número do Rewatch em tipografia de capa. A palavra mais comprida
// define o teto do tamanho, então ela nunca é cortada no celular. O pai precisa
// de `@container`. Quebra de linha no texto vale na tela.
export function RewatchDisplay({
  children,
  size,
  as: Tag = "p",
  className,
}: {
  children: string;
  size: keyof typeof SIZE;
  as?: "p" | "h1" | "h2" | "span";
  className?: string;
}) {
  const longest = Math.max(...children.split(/[\s-]+/).map((w) => w.length), 1);
  return (
    <Tag
      className={cn("text-rewatch-display whitespace-pre-line", className)}
      style={
        {
          "--rewatch-size": SIZE[size],
          "--rewatch-fit": Math.round(100 / (longest * LETTER)),
        } as CSSProperties
      }
    >
      {children}
    </Tag>
  );
}
