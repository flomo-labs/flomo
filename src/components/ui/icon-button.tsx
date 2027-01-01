import type { ComponentProps } from "react";
import { cva } from "class-variance-authority";
import { Button } from "@/components/ui/button";

// Fundo e contorno de cada estilo. O contorno de `filled` vai num pseudo
// elemento (como no `Avatar`) para não mexer no tamanho do botão.
const toneClass = {
  // Preenchido: o mesmo fundo dos campos e do botão `outline` (`field-fill`,
  // sem contorno), para telas comuns (voltar, mais, filtro).
  filled: "",
  // Sem fundo: ação repetida em cada linha de uma lista (subir e descer), para
  // o nome e o interruptor se destacarem.
  plain: "text-muted-foreground",
  // Translúcido: sobre conteúdo que rola (rolar ao topo, fechar a busca).
  translucent:
    "border-border bg-nav-surface shadow-elevation-1 hover:bg-surface-raised!",
  // Contraste: sobre imagem (setas das listas de pôsteres), onde o translúcido
  // some na arte.
  contrast:
    "bg-foreground text-background shadow-elevation-2 hover:bg-foreground/85 hover:text-background active:bg-foreground/80",
} as const;

// Ícone: 16px no mouse, 20px no toque (alvo de 44px).
const iconSizeClass =
  "[&_svg:not([class*='size-'])]:size-4 pointer-coarse:[&_svg:not([class*='size-'])]:size-5";

const sizeMap = {
  // 40px, 44px no toque (a mesma altura dos campos e do botão `lg`).
  default: "icon-lg",
  // 32px, 44px no toque.
  sm: "icon-sm",
  // 40px, 44px no toque.
  lg: "icon-lg",
  // Sempre 44px (botão flutuante).
  touch: "icon-touch",
} as const;

export const iconButtonVariants = cva(iconSizeClass, {
  variants: { tone: toneClass },
  defaultVariants: { tone: "filled" },
});

type IconButtonProps = Omit<
  ComponentProps<typeof Button>,
  "variant" | "size" | "aria-label"
> & {
  // Obrigatório: o botão não tem texto visível.
  "aria-label": string;
  tone?: keyof typeof toneClass;
  size?: keyof typeof sizeMap;
};

// Botão circular só com ícone (voltar, rolar ao topo, fechar a busca).
// O ícone vem como filho (`<Icon />`) e herda o tamanho (16/20px).
function IconButton({
  tone = "filled",
  size = "default",
  className,
  ...props
}: IconButtonProps) {
  return (
    <Button
      variant={tone === "filled" ? "outline" : "ghost"}
      size={sizeMap[size]}
      className={iconButtonVariants({ tone, className })}
      {...props}
    />
  );
}

export { IconButton };
