import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PositionTag } from "@/components/catalog/position-tag";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { tmdbImageUrl } from "@/infra/catalog/tmdb/images";
import type { FollowingRow } from "./following-list";
import { QueueTapTargets } from "./queue-tap-targets";

// Destaque de Seguintes (#1216): o primeiro item da fila, com a imagem do
// título (quando há) e o botão grande de marcar (`action`).
export function NextUpCard({
  row,
  movieLabel,
  onOpen,
  action,
}: {
  row: FollowingRow;
  movieLabel: string;
  onOpen: () => void;
  action: ReactNode;
}) {
  const src = tmdbImageUrl(row.backdropPath, "w780");
  const detail = [row.position ? row.episodeName : movieLabel, row.runtime]
    .filter(Boolean)
    .join(" · ");
  return (
    <Card
      padding="none"
      className="group/card relative isolate overflow-hidden"
    >
      {src ? (
        <div className="relative h-42.5 bg-muted md:h-82.5">
          <Image
            src={src}
            alt=""
            fill
            sizes="(min-width: 768px) 40rem, 100vw"
            unoptimized
            loading="eager"
            className="object-cover"
          />
        </div>
      ) : null}
      <QueueTapTargets row={row} onOpen={onOpen} />
      <div className="flex flex-col gap-2.5 p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <Link
            href={row.href}
            prefetch={false}
            className="relative z-10 w-fit max-w-full truncate text-lg font-bold hover:text-accent-text"
          >
            {row.title}
          </Link>
          <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
            {row.position ? <PositionTag>{row.position}</PositionTag> : null}
            <span className="truncate">{detail}</span>
          </div>
        </div>
        {row.season ? (
          <div className="flex flex-col gap-1.5">
            <Progress
              value={row.season.watched}
              max={row.season.released}
              aria-label={row.season.label}
            />
            <span aria-hidden className="text-xs text-muted-foreground">
              {row.season.label}
            </span>
          </div>
        ) : null}
        <div className="relative z-10">{action}</div>
      </div>
    </Card>
  );
}
