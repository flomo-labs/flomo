import { Badge } from "@/components/ui/badge";
import {
  WHATS_NEW_KIND_LABEL,
  type WhatsNewItem as Item,
} from "@/content/whats-new";

// Uma novidade ou correção da lista de "O que há de novo": selo do tipo, título
// e uma ou duas linhas de descrição.
export function WhatsNewItem({ item }: { item: Item }) {
  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <Badge variant={item.kind === "new" ? "default" : "outline"}>
          {WHATS_NEW_KIND_LABEL[item.kind]}
        </Badge>
        <h3 className="text-sm font-semibold">{item.title}</h3>
      </div>
      <p className="text-sm text-muted-foreground">{item.description}</p>
    </li>
  );
}
