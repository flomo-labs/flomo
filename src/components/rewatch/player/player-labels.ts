import type { RewatchText } from "../format";
import type { Story } from "../stories/story";

export type PlayerLabels = {
  watch: string;
  title: string;
  help: string;
  close: string;
  previous: string;
  next: string;
  pause: string;
  resume: string;
  loadError: string;
  // Um por story: "Story 2 de 13: Tempo na tela".
  positions: string[];
};

// Textos do tocador, resolvidos no servidor.
export function playerLabels(
  { t }: RewatchText,
  year: number,
  stories: readonly Story[],
): PlayerLabels {
  return {
    watch: t("stories.watch"),
    title: t("stories.title", { year }),
    help: t("stories.help"),
    close: t("stories.close"),
    previous: t("stories.previous"),
    next: t("stories.next"),
    pause: t("stories.pause"),
    resume: t("stories.resume"),
    loadError: t("stories.loadError"),
    positions: stories.map((story, i) =>
      t("stories.position", {
        number: i + 1,
        total: stories.length,
        name: story.label,
      }),
    ),
  };
}
