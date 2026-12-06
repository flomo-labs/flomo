"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { CatalogRef } from "@/domain/catalog/types";
import type { ImportPendingRow as PendingData } from "@/domain/import/ports";

const refKey = (r: CatalogRef) => `${r.mediaType}:${r.externalId}`;

function describe(p: PendingData): string {
  const year = p.year ? ` (${p.year})` : "";
  if (p.kind === "episode" && p.seasonNumber !== null) {
    return `${p.rawTitle} T${p.seasonNumber}:E${p.episodeNumber ?? "?"}`;
  }
  return `${p.rawTitle}${year}`;
}

const KIND_LABEL = { series: "Série", episode: "Episódio", movie: "Filme" };

// Um item sem correspondência certa (#224): o título do arquivo, até 5
// candidatos do catálogo (o mais provável já marcado) e Confirmar ou Ignorar.
// A linha não é um cartão: vive numa lista separada por divisor.
export function ImportPendingRow({
  pending,
  busy,
  onConfirm,
  onIgnore,
}: {
  pending: PendingData;
  busy: boolean;
  onConfirm: (ref: CatalogRef) => void;
  onIgnore: () => void;
}) {
  const name = useId();
  const [chosen, setChosen] = useState<string | null>(
    pending.preselected ? refKey(pending.preselected) : null,
  );
  const selected = pending.candidates.find((c) => refKey(c.ref) === chosen);
  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex flex-col gap-0.5">
        <p className="text-xs text-muted-foreground">
          {KIND_LABEL[pending.kind]} do arquivo
        </p>
        <p className="font-medium break-words">{describe(pending)}</p>
      </div>
      {pending.candidates.length > 0 ? (
        <RadioGroup
          aria-label={`Escolha o título certo para ${pending.rawTitle}`}
          value={chosen ?? ""}
          onValueChange={(value) => setChosen(String(value))}
          disabled={busy}
        >
          {pending.candidates.map((c) => {
            const id = `${name}-${refKey(c.ref)}`;
            return (
              <div key={refKey(c.ref)} className="flex items-center gap-2">
                <RadioGroupItem id={id} value={refKey(c.ref)} />
                <Label htmlFor={id} className="font-normal break-words">
                  {c.title}
                  {c.releaseDate ? ` (${c.releaseDate.slice(0, 4)})` : ""}
                </Label>
              </div>
            );
          })}
        </RadioGroup>
      ) : (
        <p className="text-sm text-muted-foreground">
          Não achamos nenhum título parecido no catálogo.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Nenhum é o certo? Ignore e adicione o título pela Busca.
      </p>
      <div className="flex flex-wrap gap-2">
        {/* Tamanho padrão de propósito: com `size="sm"` o `cn` do projeto perde a
            cor do texto do `default` (ver PR). */}
        <Button
          disabled={busy || !selected}
          onClick={() => selected && onConfirm(selected.ref)}
        >
          Confirmar
        </Button>
        <Button variant="outline" disabled={busy} onClick={onIgnore}>
          Ignorar
        </Button>
      </div>
    </li>
  );
}
