import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";
import { cardVariants } from "@/components/ui/card";

// Lista agrupada do Flomo (#545), estilo iOS: um único cartão com as linhas
// (`ListRow`) separadas por divisor fino, recuado até o começo do texto (a linha
// muda o recuo com `--list-inset`). Cartão não entra em cartão: as
// linhas não têm fundo próprio. `padding="none"` porque cada linha cuida da
// própria área de toque; `overflow-hidden` recorta o hover nos cantos.
// Use `render={<ul />}` quando as linhas forem `li`.
export function ListGroup({
  className,
  render,
  ...props
}: useRender.ComponentProps<"div">) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(
          cardVariants({ padding: "none" }),
          "overflow-hidden *:relative [&>*+*]:before:absolute [&>*+*]:before:top-0 [&>*+*]:before:right-0 [&>*+*]:before:left-(--list-inset,--spacing(4)) [&>*+*]:before:h-px [&>*+*]:before:bg-border",
          // Linha com ícone: o texto começa depois do quadrado.
          "*:has-data-[slot=list-row-icon]:[--list-inset:--spacing(14.5)]",
          className,
        ),
      },
      props,
    ),
    render,
    state: { slot: "list-group" },
  });
}
