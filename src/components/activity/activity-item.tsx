import Link from "next/link";
import type { DrawerItem } from "@/app/_activity/drawer-items";
import { Icon } from "@/components/icon";
import { UserAvatar } from "@/components/profile/user-avatar";
import { cn } from "@/lib/utils";

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

// "há 2 horas", "ontem". Só roda no cliente depois de abrir o drawer.
export function formatAgo(iso: string, now = Date.now()): string {
  const diff = new Date(iso).getTime() - now;
  const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
  for (const [unit, ms] of UNITS) {
    if (Math.abs(diff) >= ms) return rtf.format(Math.round(diff / ms), unit);
  }
  return rtf.format(0, "minute");
}

// Uma linha do drawer: foto, "fulano assistiu Título T1 E1 a T1 E3" e, se
// houver, a nota (★) ou o comentário (com o aviso no lugar se tiver spoiler).
// Sem pré-carregamento: a barra fica aberta e cada ação refaria o de todas as
// linhas, e cada pedido passa pelo proxy.
export function ActivityItem({
  item,
  onNavigate,
}: {
  item: DrawerItem;
  // Chamado ao abrir o comentário (a folha do celular se fecha).
  onNavigate?: () => void;
}) {
  return (
    <li className="flex gap-3 py-3">
      <Link
        href={`/@${item.actor.handle}`}
        prefetch={false}
        className="shrink-0"
      >
        <UserAvatar
          avatarUrl={item.actor.avatarUrl}
          displayName={item.actor.displayName}
          handle={item.actor.handle}
        />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-sm break-words text-muted-foreground">
          <Link
            href={`/@${item.actor.handle}`}
            prefetch={false}
            className="font-semibold text-foreground"
          >
            {item.actor.name}
          </Link>{" "}
          {item.verb}{" "}
          <Link
            href={item.titleHref}
            prefetch={false}
            className="font-semibold text-foreground"
          >
            {item.titleName}
          </Link>
          {item.range ? <span> {item.range}</span> : null}
          {item.stars ? <span> · {item.stars} ★</span> : null}
          {item.team ? <span> · {item.team}</span> : null}
        </p>
        {item.comment ? (
          <Link
            href={item.comment.href}
            prefetch={false}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-2 rounded-field text-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              item.comment.spoiler
                ? "text-muted-foreground italic hover:text-foreground"
                : "bg-muted px-3 py-2 hover:bg-foreground/10",
            )}
          >
            <span className="line-clamp-3 min-w-0 flex-1 break-words">
              {item.comment.text}
            </span>
            <Icon name="chevronForward" className="size-4 shrink-0" />
          </Link>
        ) : null}
        <time
          dateTime={item.occurredAt}
          className="text-xs text-muted-foreground"
        >
          {formatAgo(item.occurredAt)}
        </time>
      </div>
    </li>
  );
}
