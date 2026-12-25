import type { Story } from "../stories/story";

// Quadro de um story: o fundo e o texto, que nunca é animado. O desenho da cena
// passa por cima, num canvas só.
export function StoryFrame({ story }: { story: Story }) {
  return (
    <section
      data-frame=""
      data-rewatch-tone={story.tone}
      aria-label={story.label}
      className="invisible absolute inset-0 overflow-hidden bg-rewatch text-rewatch-foreground"
    >
      {story.body}
    </section>
  );
}
