"use client";

import { useState } from "react";
import type { StarRatingLabels } from "@/components/star-rating";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ComparisonButton } from "./comparison-button";
import { ComparisonFlow, type ComparisonLabels } from "./comparison-flow";

// Tira-teima (#286): botão junto das estrelas que abre a folha de comparação.
export function RatingComparison({
  target,
  starLabels,
  labels,
}: {
  target: { titleId: string } | { episodeId: string };
  starLabels: StarRatingLabels;
  labels: ComparisonLabels;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ComparisonButton
        label={labels.trigger}
        className="basis-full"
        onClick={() => setOpen(true)}
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <ComparisonFlow
            target={target}
            starLabels={starLabels}
            labels={labels}
            onLeave={() => setOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
