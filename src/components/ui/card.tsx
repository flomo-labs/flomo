import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

// Cartão do Flomo (#539): superfície preenchida, sem borda; a separação vem da
// cor (`bg-surface`) e, no tema claro, de `shadow-card`. Só tokens, então vale
// nos dois temas. Para link ou botão que precisa parecer um cartão, use
// `cardVariants` direto no elemento (evita aninhar interativos).
export const cardVariants = cva("rounded-card", {
  variants: {
    // `default` sobe da página; `raised` é um bloco secundário dentro dela
    // (médias, avisos); `highlight` chama atenção com o degradê do acento;
    // `selected` marca o item escolhido; `dashed` é só para áreas de soltar arquivo e o cartão do roadmap (o estado vazio é preenchido, #613); `destructive`
    // avisa de algo que apaga ou falhou.
    variant: {
      default: "bg-surface shadow-card",
      raised: "bg-surface-raised",
      highlight: "bg-linear-to-br from-rank-from/12 to-rank-to/12",
      selected: "bg-surface-raised ring-2 ring-accent-text",
      dashed: "border border-dashed border-border",
      destructive: "bg-destructive/10",
    },
    // Resposta ao ponteiro e ao teclado; o foco só aparece quando o próprio
    // cartão recebe foco (não quando um filho recebe).
    interactive: {
      true: "transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
      false: "",
    },
    // `none` quando o conteúdo cuida do próprio espaço (acordeão, linha com
    // área de toque).
    padding: {
      none: "",
      sm: "px-3 py-2",
      md: "p-3",
      lg: "p-4",
    },
  },
  defaultVariants: { variant: "default", interactive: false, padding: "md" },
});

function Card({
  className,
  variant,
  interactive,
  padding,
  render,
  ...props
}: useRender.ComponentProps<"div"> & VariantProps<typeof cardVariants>) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(
          cardVariants({ variant, interactive, padding }),
          className,
        ),
      },
      props,
    ),
    render,
    state: { slot: "card", variant },
  });
}

export { Card };
