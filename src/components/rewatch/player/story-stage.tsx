"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { RewatchShare, type RewatchShareLabels } from "../share/rewatch-share";
import type { Story } from "../stories/story";
import type { PlayerLabels } from "./player-labels";
import { StoryChrome } from "./story-chrome";
import type { StoryEngine } from "./story-engine";
import { StoryFrame } from "./story-frame";

export type StoryEngineClass = typeof StoryEngine;

// As setas começam escondidas, e o motor mostra quando o story abre.
const HIDDEN = { opacity: 0 };

// Palco dos stories: os quadros, o canvas das cenas e os controles. O motor
// cuida do resto a partir daqui.
export function StoryStage({
  Engine,
  engineRef,
  stories,
  posters,
  labels,
  share,
  hero,
  onClosed,
}: {
  Engine: StoryEngineClass;
  // Preenchido aqui, para o diálogo fechar com animação.
  engineRef: RefObject<StoryEngine | null>;
  stories: Story[];
  posters: (string | null)[];
  labels: PlayerLabels;
  share: RewatchShareLabels;
  hero: HTMLElement | null;
  onClosed: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  // Só na abertura: os stories não mudam com o diálogo aberto.
  const first = useRef({ stories, posters, hero, onClosed });
  useEffect(() => {
    const current = new Engine({
      ...first.current,
      root: root.current!,
      onIndex: setIndex,
      onPaused: setPaused,
    });
    engineRef.current = current;
    return () => {
      current.destroy();
      engineRef.current = null;
    };
  }, [Engine, engineRef]);

  const current = stories[index];
  // No celular o toque já passa os stories, e as setas só aparecem no teclado.
  // Centradas por `my-auto`, sem `translate`, que o toque do `Button` também usa:
  // a seta saltaria de lugar e o clique se perderia.
  const arrow =
    "absolute inset-y-0 my-auto rounded-pill active:not-aria-[haspopup]:translate-y-0 max-md:not-focus-visible:sr-only";
  return (
    <div ref={root} className="absolute inset-0 overflow-hidden">
      <div data-dim="" className="absolute inset-0 bg-black opacity-0" />
      <div
        data-player=""
        className="rewatch-stage invisible absolute top-0 left-0 origin-top-left touch-none overflow-hidden bg-black select-none"
      >
        <div data-pages="" className="absolute inset-0">
          {stories.map((story) => (
            <StoryFrame key={story.id} story={story} />
          ))}
          <div
            data-scene=""
            aria-hidden
            className="pointer-events-none absolute inset-0 *:size-full"
          />
          {stories.map((story) => (
            <StoryChrome
              key={story.id}
              tone={story.tone}
              count={stories.length}
              title={labels.title}
              paused={paused}
            />
          ))}
        </div>
        <div className="absolute top-[max(calc(var(--spacing)*3),env(safe-area-inset-top))] right-1.5 flex pt-0.75">
          <button
            type="button"
            aria-label={paused ? labels.resume : labels.pause}
            onClick={() => engineRef.current?.toggle()}
            className="h-[max(calc(var(--spacing)*12),2.75rem)] w-[max(calc(var(--spacing)*11),2.75rem)] rounded-control"
          />
          <button
            type="button"
            aria-label={labels.close}
            onClick={() => engineRef.current?.hide()}
            className="h-[max(calc(var(--spacing)*12),2.75rem)] w-[max(calc(var(--spacing)*11),2.75rem)] rounded-control"
          />
        </div>
        {/* Todos menos a abertura, que não tem dado para compartilhar. */}
        {current && current.id !== "opening" ? (
          <div className="absolute inset-x-0 bottom-[max(calc(var(--spacing)*12),calc(env(safe-area-inset-bottom)+2rem))] flex justify-center">
            <RewatchShare
              // Outra folha a cada story.
              key={current.id}
              story={current.id === "profile" ? undefined : current.id}
              labels={share}
              variant="secondary"
              onOpen={() => {
                if (!paused) engineRef.current?.toggle();
              }}
            />
          </div>
        ) : null}
        <div
          data-wash=""
          data-rewatch-tone="pink"
          className="pointer-events-none absolute inset-0 bg-rewatch"
        />
        <div
          data-face=""
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 origin-top-left"
        />
      </div>
      <Button
        data-arrow=""
        style={HIDDEN}
        size="icon"
        variant="secondary"
        aria-label={labels.previous}
        disabled={index === 0}
        onClick={() => engineRef.current?.previous()}
        className={`${arrow} left-2 md:left-[calc(50%-15.75rem-4rem)]`}
      >
        <Icon name="chevronBack" />
      </Button>
      <Button
        data-arrow=""
        style={HIDDEN}
        size="icon"
        variant="secondary"
        aria-label={labels.next}
        disabled={index === stories.length - 1}
        onClick={() => engineRef.current?.next()}
        className={`${arrow} right-2 md:right-[calc(50%-15.75rem-4rem)]`}
      >
        <Icon name="chevronForward" />
      </Button>
      <p aria-live="polite" className="sr-only">
        {labels.positions[index]}
      </p>
    </div>
  );
}
