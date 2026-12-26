"use client";

import { useState, type ComponentProps } from "react";
import { SegmentedControl } from "@/components/segmented-control";
import {
  ShareImage,
  type ShareImageLabels,
} from "@/components/story/share-image";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  REWATCH_MEDALS,
  type RewatchMedal,
  type RewatchShareStory,
} from "@/contracts/rewatch-card";

export type RewatchShareLabels = ShareImageLabels & {
  open: string;
  medal: string;
  original: string;
  singleColor: string;
  showName: string;
  showRating: string;
};

// Botão de compartilhar o Rewatch em imagem (#1023) e a folha dele.
export function RewatchShare({
  labels,
  story,
  onOpen,
  ...button
}: {
  labels: RewatchShareLabels;
  // Sem ele, a imagem do perfil.
  story?: RewatchShareStory;
  onOpen?: () => void;
} & Pick<ComponentProps<typeof Button>, "variant" | "className">) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        size="lg"
        {...button}
        onClick={() => {
          onOpen?.();
          setOpen(true);
        }}
      >
        {labels.open}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <Sheet labels={labels} story={story} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function Sheet({
  labels,
  story,
}: {
  labels: RewatchShareLabels;
  story?: RewatchShareStory;
}) {
  const [medal, setMedal] = useState<RewatchMedal>("original");
  const [showName, setShowName] = useState(true);
  const [showRating, setShowRating] = useState(true);
  const names: Record<RewatchMedal, string> = {
    original: labels.original,
    "uma-cor": labels.singleColor,
  };
  const params = new URLSearchParams(story ? { story } : { medalha: medal });
  if (!showName) params.set("nome", "0");
  if (!showRating) params.set("notas", "0");
  const toggles = [
    {
      key: "name",
      label: labels.showName,
      checked: showName,
      onChange: setShowName,
    },
    // Só os favoritos têm nota que dá para esconder.
    ...(story === "favorites"
      ? [
          {
            key: "rating",
            label: labels.showRating,
            checked: showRating,
            onChange: setShowRating,
          },
        ]
      : []),
  ];
  return (
    <ShareImage
      src={`/api/rewatch-card?${params}`}
      fileName="flomo-rewatch.png"
      labels={labels}
      toggles={toggles}
      picker={
        story ? null : (
          <SegmentedControl
            ariaLabel={labels.medal}
            value={medal}
            onChange={setMedal}
            options={REWATCH_MEDALS.map((value) => ({
              value,
              label: names[value],
            }))}
          />
        )
      }
    />
  );
}
