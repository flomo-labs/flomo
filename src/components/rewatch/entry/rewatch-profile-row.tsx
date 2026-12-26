import Link from "next/link";
import { Icon } from "@/components/icon";
import { Card } from "@/components/ui/card";

// Entrada do Rewatch no próprio perfil (#1024), durante toda a temporada. A
// linha inteira é o link.
export function RewatchProfileRow({
  title,
  action,
}: {
  title: string;
  action: string;
}) {
  return (
    <Card
      interactive
      padding="lg"
      render={<Link href="/rewatch" />}
      className="flex items-center justify-between gap-3"
    >
      <span className="font-semibold">{title}</span>
      <span className="flex items-center gap-1 text-sm font-semibold text-accent-text">
        {action}
        <Icon name="chevronForward" className="size-4" />
      </span>
    </Card>
  );
}
