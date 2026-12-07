import { Badge } from "@/components/ui/badge";
import {
  ROADMAP_STATUS_LABEL,
  type RoadmapItem,
  type RoadmapStatus,
} from "@/content/roadmap";
import { cn } from "cn";

// O nível do status vem do peso: cheio (em desenvolvimento), contorno rosa
// (planejado) e contorno cinza (em estudo). O marcador, a etiqueta e a linha que
// chega até o marcador usam o mesmo tom.
const TONE: Record<
  RoadmapStatus,
  { marker: string; badge: string; line: string }
> = {
  "in-progress": {
    marker: "bg-primary text-primary-foreground",
    badge: "",
    line: "not-last:before:bg-primary",
  },
  planned: {
    marker: "border-2 border-accent-text text-accent-text",
    badge: "border-accent-text! text-accent-text!",
    line: "not-last:before:bg-accent-text",
  },
  exploring: {
    marker: "border-2 border-muted-foreground text-muted-foreground",
    badge: "border-muted-foreground! text-muted-foreground!",
    line: "not-last:before:bg-muted-foreground",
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
              TONE[item.status].marker,
            )}
          >
            {index + 1}
          </span>
          <div className="flex flex-col gap-1 pt-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold">{item.title}</h2>
              <Badge
                variant={item.status === "in-progress" ? "default" : "outline"}
                className={TONE[item.status].badge}
              >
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
