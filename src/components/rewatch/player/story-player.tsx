"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { toast } from "sonner";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import type { RewatchShareLabels } from "../share/rewatch-share";
import type { Story } from "../stories/story";
import type { StoryEngine } from "./story-engine";
import type { PlayerLabels } from "./player-labels";
import { StoryStage, type StoryEngineClass } from "./story-stage";

// O motor e as cenas só descem quando a pessoa vai assistir.
const load = () => import("./story-engine");

// Botão "Assistir meu Rewatch" e os stories em tela cheia. O diálogo dá o foco
// preso, o Esc e a trava da rolagem. Abrir e fechar são do motor: o story nasce
// do cartão da página e volta para ele.
export function StoryPlayer({
  stories,
  posters,
  labels,
  share,
}: {
  stories: Story[];
  posters: (string | null)[];
  labels: PlayerLabels;
  share: RewatchShareLabels;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const engine = useRef<StoryEngine>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [Engine, setEngine] = useState<StoryEngineClass | null>(null);
  const [hero, setHero] = useState<HTMLElement | null>(null);

  const watch = async () => {
    try {
      const { StoryEngine } = await load();
      setHero(trigger.current?.closest<HTMLElement>("[data-hero]") ?? null);
      setEngine(() => StoryEngine);
    } catch {
      toast.error(labels.loadError);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    // A folha de compartilhar é um portal: as teclas dela chegam aqui pelo
    // React e não podem passar story.
    if (!e.currentTarget.contains(e.target as Node)) return;
    const onButton = (e.target as Element).closest("button");
    if (e.key === "ArrowRight") engine.current?.next();
    else if (e.key === "ArrowLeft") engine.current?.previous();
    else if (e.key === " " && !onButton) engine.current?.toggle();
    else return;
    e.preventDefault();
  };

  return (
    <>
      <Button
        ref={trigger}
        size="lg"
        variant="secondary"
        className="self-start"
        onPointerEnter={() => void load().catch(() => {})}
        onClick={watch}
      >
        <Icon name="play" />
        {labels.watch}
      </Button>
      <Dialog.Root
        open={Engine !== null}
        onOpenChange={(open) => {
          if (!open) engine.current?.hide();
        }}
      >
        <Dialog.Portal>
          <Dialog.Popup
            ref={popup}
            initialFocus={popup}
            onKeyDown={onKeyDown}
            finalFocus={trigger}
            className="fixed inset-0 z-overlay outline-none"
          >
            <Dialog.Title className="sr-only">{labels.title}</Dialog.Title>
            <Dialog.Description className="sr-only">
              {labels.help}
            </Dialog.Description>
            {Engine ? (
              <StoryStage
                Engine={Engine}
                engineRef={engine}
                stories={stories}
                posters={posters}
                labels={labels}
                share={share}
                hero={hero}
                onClosed={() => setEngine(null)}
              />
            ) : null}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
