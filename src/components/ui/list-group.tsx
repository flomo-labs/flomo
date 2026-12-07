import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";
import { cardVariants } from "@/components/ui/card";

// Lista agrupada do Flomo (#545), estilo iOS: um único cartão com as linhas
// (`ListRow`) separadas por divisor fino. Cartão não entra em cartão: as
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
          "divide-y divide-border overflow-hidden",
          className,
        ),
      },
      props,
    ),
    render,
    state: { slot: "list-group" },
  });
}
