import { Badge } from "@/components/ui/badge";
import {
  ROADMAP_STATUS_LABEL,
  type RoadmapItem,
  type RoadmapStatus,
} from "@/content/roadmap";
import { cn } from "cn";

// Três níveis do rosa de marca, do mais forte (mais perto de sair) ao mais
// suave. O mesmo tom vale para o marcador, a etiqueta e a linha que chega até
// o marcador.
const TONE: Record<RoadmapStatus, { fill: string; line: string }> = {
  "in-progress": {
    fill: "bg-primary text-primary-foreground",
    line: "not-last:before:bg-primary",
  },
  planned: {
    fill: "bg-primary/50 text-foreground",
    line: "not-last:before:bg-primary/50",
  },
  exploring: {
    fill: "bg-primary/12 text-foreground",
    line: "not-last:before:bg-primary/12",
  },
};

// A posição na lista é a proximidade de lançamento (1 = mais próximo).
export function RoadmapList({ items }: { items: readonly RoadmapItem[] }) {
  return (
    <ol className="flex flex-col">
      {items.map((item, index) => (
        <li
          key={item.id}
          className={cn(
            "relative grid grid-cols-[2.25rem_1fr] gap-4 pb-5 last:pb-0",
            // Linha ligando este marcador ao próximo.
            "not-last:before:absolute not-last:before:top-9 not-last:before:bottom-0 not-last:before:left-[1.0625rem] not-last:before:w-0.5",
            // A linha recebe a cor do próximo marcador.
            items[index + 1] && TONE[items[index + 1].status].line,
          )}
        >
          <span
            aria-hidden
            className={cn(
              "flex size-control items-center justify-center rounded-full text-sm font-semibold",
              TONE[item.status].fill,
            )}
          >
            {index + 1}
          </span>
          <div className="flex flex-col gap-1 pt-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold">{item.title}</h2>
              <Badge className={TONE[item.status].fill}>
                {ROADMAP_STATUS_LABEL[item.status]}
              </Badge>
            </div>
            <p className="text-muted-foreground">{item.description}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
