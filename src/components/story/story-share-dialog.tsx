"use client";

import { useState } from "react";
import { SegmentedControl } from "@/components/segmented-control";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { STORY_MODELS, type StoryModel } from "@/contracts/story";
import { ShareImage, type ShareImageLabels } from "./share-image";

export type StoryShareLabels = ShareImageLabels & {
  model: string;
  holofote: string;
  telaCheia: string;
  showRating: string;
  showDate: string;
};

export type StoryTarget = { titleId: string } | { episodeId: string };

type Props = {
  target: StoryTarget;
  // Sem nota, o interruptor dela não teria efeito e não aparece.
  hasRating: boolean;
  labels: StoryShareLabels;
};

const FILE_NAME = "flomo-story.png";

// Folha de "Compartilhar story" (#957): imagem do servidor (#956), escolha do
// modelo e do que esconder.
export function StoryShareDialog({
  open,
  onOpenChange,
  ...props
}: Props & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <StoryShare {...props} />
      </DialogContent>
    </Dialog>
  );
}

function storyUrl(
  target: StoryTarget,
  model: StoryModel,
  showRating: boolean,
  showDate: boolean,
): string {
  const params = new URLSearchParams(
    "titleId" in target
      ? { titulo: target.titleId }
      : { episodio: target.episodeId },
  );
  params.set("modelo", model);
  if (!showRating) params.set("nota", "0");
  if (!showDate) params.set("data", "0");
  return `/api/story?${params}`;
}

function StoryShare({ target, hasRating, labels }: Props) {
  const [model, setModel] = useState<StoryModel>("holofote");
  const [showRating, setShowRating] = useState(true);
  const [showDate, setShowDate] = useState(true);

  const modelLabels: Record<StoryModel, string> = {
    holofote: labels.holofote,
    "tela-cheia": labels.telaCheia,
  };
  const toggles = [
    ...(hasRating
      ? [
          {
            key: "rating",
            label: labels.showRating,
            checked: showRating,
            onChange: setShowRating,
          },
        ]
      : []),
    {
      key: "date",
      label: labels.showDate,
      checked: showDate,
      onChange: setShowDate,
    },
  ];

  return (
    <ShareImage
      src={storyUrl(target, model, showRating, showDate)}
      fileName={FILE_NAME}
      labels={labels}
      toggles={toggles}
      picker={
        <SegmentedControl
          ariaLabel={labels.model}
          value={model}
          onChange={setModel}
          options={STORY_MODELS.map((value) => ({
            value,
            label: modelLabels[value],
          }))}
        />
      }
    />
  );
}
