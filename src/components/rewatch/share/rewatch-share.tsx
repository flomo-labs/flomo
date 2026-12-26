"use client";

import { useState, type ComponentProps } from "react";
import { SegmentedControl } from "@/components/segmented-control";
import {
  ShareImage,
  type ShareImageLabels,
} from "@/components/story/share-image";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { REWATCH_MEDALS, type RewatchMedal } from "@/contracts/rewatch-card";

export type RewatchShareLabels = ShareImageLabels & {
  open: string;
  medal: string;
  original: string;
  singleColor: string;
  showName: string;
};

// Botão de compartilhar o Rewatch em imagem (#1023) e a folha dele.
export function RewatchShare({
  labels,
  onOpen,
  ...button
}: {
  labels: RewatchShareLabels;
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
          <Sheet labels={labels} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function Sheet({ labels }: { labels: RewatchShareLabels }) {
  const [medal, setMedal] = useState<RewatchMedal>("original");
  const [showName, setShowName] = useState(true);
  const names: Record<RewatchMedal, string> = {
    original: labels.original,
    "uma-cor": labels.singleColor,
  };
  return (
    <ShareImage
      src={`/api/rewatch-card?medalha=${medal}${showName ? "" : "&nome=0"}`}
      fileName="flomo-rewatch.png"
      labels={labels}
      toggles={[
        {
          key: "name",
          label: labels.showName,
          checked: showName,
          onChange: setShowName,
        },
      ]}
      picker={
        <SegmentedControl
          ariaLabel={labels.medal}
          value={medal}
          onChange={setMedal}
          options={REWATCH_MEDALS.map((value) => ({
            value,
            label: names[value],
          }))}
        />
      }
    />
  );
}
