"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import type { DiscoverRatingValue } from "@/contracts/catalog";
import { formatStars } from "@/lib/rating-range";

export type RatingRangeFilterLabels = {
  // "Todas as notas" (faixa inteira).
  all: string;
  // "De {min} a {max} estrelas".
  range: string;
  // "{value} estrela" (até 1) e "{value} estrelas".
  star: string;
  stars: string;
  minThumb: string;
  maxThumb: string;
  clear: string;
  clearAria: string;
};

const LOWEST = 0;
const HIGHEST = 5;

// Faixa de nota com dois pontos, de meia em meia estrela (#437). O texto
// acompanha o arrasto e a escolha só vale ao soltar (`onChange`). A faixa
// inteira é o mesmo que sem filtro: os dois limites saem como `undefined`.
export function RatingRangeFilter({
  min,
  max,
  labels,
  onChange,
}: {
  min?: DiscoverRatingValue;
  max?: DiscoverRatingValue;
  labels: RatingRangeFilterLabels;
  onChange: (
    min: DiscoverRatingValue | undefined,
    max: DiscoverRatingValue | undefined,
  ) => void;
}) {
  const committed = [Number(min ?? LOWEST), Number(max ?? HIGHEST)];
  const committedKey = committed.join("-");
  const [draft, setDraft] = useState(committed);
  const [seenKey, setSeenKey] = useState(committedKey);
  // A URL mudou por fora (chip removido, "Limpar", Voltar): os pontos seguem.
  if (seenKey !== committedKey) {
    setSeenKey(committedKey);
    setDraft(committed);
  }

  const stars = (value: number) =>
    (value <= 1 ? labels.star : labels.stars).replace(
      "{value}",
      formatStars(value),
    );
  const [low, high] = draft;
  const text =
    low === LOWEST && high === HIGHEST
      ? labels.all
      : low === high
        ? stars(low)
        : labels.range
            .replace("{min}", formatStars(low))
            .replace("{max}", formatStars(high));

  return (
    <div className="flex flex-col px-3">
      <span className="flex min-h-control items-center text-sm font-medium">
        {text}
      </span>
      <Slider
        min={LOWEST}
        max={HIGHEST}
        step={0.5}
        value={draft}
        thumbLabels={[labels.minThumb, labels.maxThumb]}
        getValueText={stars}
        onValueChange={(value) => setDraft([...value])}
        onValueCommitted={(value) => {
          const [from, to] = value;
          if (from === committed[0] && to === committed[1]) return;
          onChange(
            from > LOWEST ? (String(from) as DiscoverRatingValue) : undefined,
            to < HIGHEST ? (String(to) as DiscoverRatingValue) : undefined,
          );
        }}
      />
      <div className="flex min-h-control items-center justify-between px-1.5 text-xs text-muted-foreground">
        <span aria-hidden="true">{LOWEST}★</span>
        {min !== undefined || max !== undefined ? (
          <Button
            variant="link"
            size="sm"
            className="text-accent-text"
            aria-label={labels.clearAria}
            onClick={() => onChange(undefined, undefined)}
          >
            {labels.clear}
          </Button>
        ) : null}
        <span aria-hidden="true">{HIGHEST}★</span>
      </div>
    </div>
  );
}
