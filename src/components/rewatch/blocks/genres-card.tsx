import { RewatchDisplay } from "../rewatch-display";
import { RewatchCard } from "./rewatch-card";

const SIZES = ["md", "sm", "xs"] as const;

// Os três gêneros mais vistos, do maior para o menor.
export function GenresCard({
  label,
  items,
}: {
  label: string;
  // `count` já formatado para o leitor de tela ("31 títulos").
  items: { name: string; titles: number; count: string }[];
}) {
  return (
    <RewatchCard tone="amber" label={label}>
      <ol className="flex flex-col gap-3">
        {items.slice(0, SIZES.length).map((g, i) => (
          <li
            key={g.name}
            className="flex items-baseline justify-between gap-3 border-b border-current pb-1.5"
          >
            <RewatchDisplay size={SIZES[i]} as="span" className="min-w-0">
              {g.name}
            </RewatchDisplay>
            <span aria-hidden className="text-sm font-bold tabular-nums">
              {g.titles}
            </span>
            <span className="sr-only">{g.count}</span>
          </li>
        ))}
      </ol>
    </RewatchCard>
  );
}
