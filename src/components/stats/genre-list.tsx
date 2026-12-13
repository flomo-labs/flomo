// Gêneros mais vistos: nome, quantidade e uma barra proporcional ao primeiro.
// Os números estão no texto, então a barra é só reforço visual (`aria-hidden`).
export function GenreList({
  items,
  formatValue = String,
}: {
  items: { genreId: string; name: string; total: number }[];
  formatValue?: (value: number) => string;
}) {
  const max = Math.max(1, ...items.map((i) => i.total));
  return (
    <ol className="m-0 flex list-none flex-col gap-3 p-0">
      {items.map((g) => (
        <li key={g.genreId} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 break-words">{g.name}</span>
            <span className="font-medium tabular-nums">
              {formatValue(g.total)}
            </span>
          </div>
          <span aria-hidden className="h-2 rounded-full bg-muted">
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${(g.total / max) * 100}%` }}
            />
          </span>
        </li>
      ))}
    </ol>
  );
}
