import type { QueuedIdea } from "@/domain/idea/ports";

// Título e descrição de uma ideia na célula principal das tabelas.
export function IdeaSummary({ idea }: { idea: QueuedIdea }) {
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="font-medium break-words">{idea.title}</span>
      {idea.description ? (
        <span className="text-sm font-normal text-muted-foreground break-words">
          {idea.description}
        </span>
      ) : null}
    </span>
  );
}
