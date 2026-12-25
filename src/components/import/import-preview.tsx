import type { ReactNode } from "react";
import type { Preview } from "@/lib/import/runner";

// Prévia antes de gravar (#224): só contagens. Itens que já existem no Flomo
// ficam como estão; nada é sobrescrito.
export function ImportPreview({
  preview,
  formatLabel,
  actions,
}: {
  preview: Preview;
  formatLabel: string;
  actions: ReactNode;
}) {
  const c = preview.conflicts;
  const rows: { label: string; value: number; hint?: string }[] = [
    { label: "Novos", value: preview.imported, hint: "Serão adicionados." },
    {
      label: "Já existem no Flomo",
      value: preview.merged,
      // Com repetições, o histórico desses itens cresce: não "ficam como estão".
      hint:
        c.rewatchesAdded > 0
          ? "Nada seu é trocado nem removido."
          : "Ficam como estão: nada seu é trocado nem removido.",
    },
    ...(c.rewatchesAdded > 0
      ? [
          {
            label: "Vezes reassistidas",
            value: c.rewatchesAdded,
            hint: "Entram no histórico, além da primeira vez.",
          },
        ]
      : []),
    {
      label: "Para você revisar",
      value: preview.unmatched,
      hint: "Não achamos o título com certeza. Você confirma depois.",
    },
    {
      label: "Fora desta importação",
      value: preview.ignored,
      hint: "Especiais e itens que o catálogo não tem.",
    },
  ];
  const kept = c.ratingsKept + c.statesKept;
  // O que a importação melhora em itens que você já tinha (#584).
  const improved: string[] = [];
  const plural = (n: number, one: string, many: string) =>
    `${n} ${n === 1 ? one : many}`;
  if (c.datesFilled > 0) {
    improved.push(plural(c.datesFilled, "data", "datas"));
  }
  if (c.ratingsFilled > 0) {
    improved.push(plural(c.ratingsFilled, "nota", "notas"));
  }
  if (c.seriesPromoted > 0) {
    improved.push(
      plural(c.seriesPromoted, "série em Assistindo", "séries em Assistindo"),
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Arquivo reconhecido: {formatLabel}. Nada foi gravado ainda.
      </p>
      <dl className="flex flex-col divide-y divide-border text-sm">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-4 py-2"
          >
            <div className="min-w-0">
              <dt className="font-medium">{row.label}</dt>
              {row.hint ? (
                <dd className="text-xs text-muted-foreground">{row.hint}</dd>
              ) : null}
            </div>
            <dd className="font-semibold tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
      {improved.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Nos itens que você já tinha, vamos preencher o que estava vazio e
          melhorar o que o histórico mostra: {improved.join(", ")}.
        </p>
      ) : null}
      {kept > 0 ? (
        <p className="text-xs text-muted-foreground">
          Em {kept} {kept === 1 ? "item" : "itens"} que você já tinha, mantemos
          a sua nota ou o seu estado da série em vez dos do arquivo.
        </p>
      ) : null}
      <p className="text-xs text-muted-foreground">
        O que for importado não aparece para os amigos nem entra nas
        estatísticas por período. Dá para desfazer tudo depois.
      </p>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </div>
  );
}
