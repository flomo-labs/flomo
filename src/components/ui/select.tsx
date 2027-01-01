"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { cn } from "cn";
import { Icon } from "@/components/icon";

const Select = SelectPrimitive.Root;

// Itens no mesmo visual do `DropdownMenu`: de ponta a ponta, com divisor.
// Gatilho neutro (campo com borda). Para o seletor embutido em um título,
// passe as classes do estilo desejado em `className` (ver FilterSelect).
function SelectTrigger({
  className,
  children,
  ...props
}: SelectPrimitive.Trigger.Props) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(
        "group/select inline-flex h-control-lg pointer-coarse:h-touch items-center justify-between gap-1.5 rounded-full border border-transparent bg-field-fill px-4 text-base whitespace-nowrap outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon data-slot="select-icon" className="flex">
        <SelectChevron />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

// Seta do gatilho: dois traços que se encontram no centro. Com o menu aberto
// (`data-popup-open` no gatilho), cada traço gira 90° em volta do centro e a
// seta passa de "v" a "—" e a "^", sem mudar a espessura; o grupo sobe junto
// para a seta ficar centrada nos três estados. Sem animação com
// `prefers-reduced-motion`.
const CHEVRON_MOTION =
  "origin-[8px_8px] transition-[rotate,translate] duration-base ease-standard motion-reduce:transition-none";

function SelectChevron() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="size-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      aria-hidden
    >
      <g
        className={cn(
          CHEVRON_MOTION,
          "translate-y-[2.1px] group-data-popup-open/select:-translate-y-[2.1px]",
        )}
      >
        <line
          x1="8"
          y1="8"
          x2="2"
          y2="8"
          className={cn(
            CHEVRON_MOTION,
            "rotate-45 group-data-popup-open/select:-rotate-45",
          )}
        />
        <line
          x1="8"
          y1="8"
          x2="14"
          y2="8"
          className={cn(
            CHEVRON_MOTION,
            "-rotate-45 group-data-popup-open/select:rotate-45",
          )}
        />
      </g>
    </svg>
  );
}

function SelectValue({ ...props }: SelectPrimitive.Value.Props) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />;
}

function SelectContent({
  className,
  align = "start",
  sideOffset = 4,
  children,
  ...props
}: SelectPrimitive.Popup.Props &
  Pick<SelectPrimitive.Positioner.Props, "align" | "sideOffset">) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        className="isolate z-overlay outline-none"
        align={align}
        sideOffset={sideOffset}
        alignItemWithTrigger={false}
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          className={cn(
            "z-overlay max-h-[min(18rem,var(--available-height))] [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin] min-w-(--anchor-width) origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-card bg-popover text-popover-foreground shadow-elevation-1 ring-1 ring-foreground/10 outline-none duration-base ease-out data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-open:slide-in-from-top-2 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-closed:slide-out-to-top-2 motion-reduce:animate-none",
            className,
          )}
          {...props}
        >
          <SelectPrimitive.List>{children}</SelectPrimitive.List>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

function SelectItem({
  className,
  children,
  ...props
}: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "relative flex min-h-control cursor-pointer data-disabled:cursor-default items-center gap-2 border-border not-first:border-t py-1.5 pr-9 pl-3.5 text-sm outline-none select-none data-highlighted:bg-foreground/10 data-disabled:pointer-events-none data-disabled:opacity-50 pointer-coarse:min-h-touch",
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator className="absolute right-3.5 flex">
        <Icon name="check" className="size-4" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue };
