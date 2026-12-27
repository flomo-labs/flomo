import { filterChipClass } from "@/components/catalog/filter-chip";
import { Icon } from "@/components/icon";
import { cn } from "@/lib/utils";

// Chip de filtro que liga e desliga (#418): mesmo desenho dos outros chips,
// com ✓ quando ligado, para o estado não depender só da cor. O nome não muda;
// quem diz o estado ao leitor de tela é o `aria-pressed`.
export function FilterToggleChip({
  label,
  pressed,
  onPressedChange,
}: {
  label: string;
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 border text-base whitespace-nowrap outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        filterChipClass(pressed),
      )}
    >
      {pressed ? <Icon name="check" className="size-4 shrink-0" /> : null}
      {label}
    </button>
  );
}
