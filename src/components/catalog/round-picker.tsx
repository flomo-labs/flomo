"use client";

import { useRouter } from "next/navigation";
import { SegmentedControl } from "@/components/segmented-control";

// Rodada mostrada nas temporadas (#91). A atual é a padrão; as anteriores
// ficam em `?rodada=`, só para consulta, então voltar funciona.
export function RoundPicker({
  titleId,
  selected,
  options,
  ariaLabel,
}: {
  titleId: string;
  selected: number;
  // Da 1ª à atual.
  options: { number: number; label: string }[];
  ariaLabel: string;
}) {
  const router = useRouter();
  const current = options.at(-1)?.number;
  return (
    // Com muitas rodadas a trilha rola de lado em vez de passar da tela.
    <div className="max-w-full self-start overflow-x-auto">
      <SegmentedControl
        value={String(selected)}
        ariaLabel={ariaLabel}
        options={options.map((o) => ({
          value: String(o.number),
          label: o.label,
        }))}
        onChange={(next) => {
          const query = Number(next) === current ? "" : `?rodada=${next}`;
          router.replace(`/titulo/${titleId}${query}`, { scroll: false });
        }}
      />
    </div>
  );
}
