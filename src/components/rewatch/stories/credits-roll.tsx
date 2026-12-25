import type { Credit } from "./credits";

// Créditos do elenco na tela escura, só enquanto a cena corre (`invisible` até
// ela mostrar). Quem usa leitor de tela já ouve o nome no story.
export function CreditsRoll({ credits }: { credits: Credit[] }) {
  return (
    <div
      data-credits=""
      data-rewatch-tone="ink"
      aria-hidden
      className="invisible absolute inset-0 overflow-hidden bg-rewatch text-rewatch-foreground"
    >
      <div className="absolute inset-x-0 top-0">
        {credits.map((credit, i) => (
          <div
            key={i}
            data-name=""
            className="flex h-12 items-center gap-5 pr-6"
          >
            <span className="w-37.5 shrink-0 truncate pl-6 text-right text-rewatch-note text-rewatch-soft">
              {credit.person}
            </span>
            <span className="truncate text-rewatch-body font-bold">
              {credit.character}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
