import { RewatchDisplay } from "../rewatch-display";

// Dois números lado a lado, cada um com a legenda embaixo. O primeiro pode ter
// a cor de destaque.
export function Figures({
  items,
  accent = false,
}: {
  items: { value: string; label: string }[];
  accent?: boolean;
}) {
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-4">
      {items.map((item, i) => (
        <div
          key={item.label}
          className="@container flex min-w-24 flex-1 flex-col-reverse justify-end gap-1"
        >
          <dt className="text-sm font-medium text-rewatch-soft">
            {item.label}
          </dt>
          <dd>
            <RewatchDisplay as="span" size="lg" accent={accent && i === 0}>
              {item.value}
            </RewatchDisplay>
          </dd>
        </div>
      ))}
    </dl>
  );
}
