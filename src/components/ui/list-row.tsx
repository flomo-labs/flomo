import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva } from "class-variance-authority";
import { cn } from "cn";
import { Icon, type IconName } from "@/components/icon";

// Linha de lista (#545), para dentro de um `ListGroup`. Ícone opcional,
// título, texto de apoio e, à direita, um valor ou ação (`trailing`) e/ou a
// seta de link (`chevron`). Altura mínima de 52px, acima do alvo de toque de 44px.
// Para link ou botão, passe `render={<Link href="..." />}`: a linha inteira
// vira o elemento interativo (`interactive` liga hover e foco visível).
export const listRowVariants = cva(
  "flex min-h-13 w-full items-center gap-3 px-4 py-2.5 text-left",
  {
    variants: {
      interactive: {
        true: "transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset",
        false: "",
      },
      destructive: { true: "text-destructive", false: "" },
    },
    defaultVariants: { interactive: false, destructive: false },
  },
);

export function ListRow({
  icon,
  title,
  description,
  trailing,
  chevron = false,
  destructive = false,
  interactive,
  className,
  titleClassName,
  descriptionClassName,
  chevronClassName,
  render,
  ...props
}: Omit<useRender.ComponentProps<"div">, "title" | "children"> & {
  icon?: IconName;
  title: React.ReactNode;
  description?: React.ReactNode;
  // Valor ou ação à direita (texto, `Badge`, interruptor).
  trailing?: React.ReactNode;
  // Seta de "abre outra tela"; use junto com `render` de link.
  chevron?: boolean;
  destructive?: boolean;
  interactive?: boolean;
  // Ajustes por breakpoint (ex.: esconder o apoio no desktop).
  titleClassName?: string;
  descriptionClassName?: string;
  chevronClassName?: string;
}) {
  const isInteractive = interactive ?? render !== undefined;
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(
          listRowVariants({ interactive: isInteractive, destructive }),
          className,
        ),
        children: (
          <>
            {icon ? (
              <span
                data-slot="list-row-icon"
                className="flex size-7.5 shrink-0 items-center justify-center rounded-lg bg-field-fill"
              >
                <Icon name={icon} className="size-4.5" />
              </span>
            ) : null}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className={cn("truncate", titleClassName)}>{title}</span>
              {description ? (
                <span
                  className={cn(
                    "text-xs text-muted-foreground",
                    descriptionClassName,
                  )}
                >
                  {description}
                </span>
              ) : null}
            </span>
            {trailing ? (
              <span className="shrink-0 text-sm text-muted-foreground">
                {trailing}
              </span>
            ) : null}
            {chevron ? (
              <Icon
                name="chevronForward"
                className={cn(
                  "size-4 shrink-0 text-muted-foreground",
                  chevronClassName,
                )}
              />
            ) : null}
          </>
        ),
      },
      props,
    ),
    render,
    state: { slot: "list-row" },
  });
}
