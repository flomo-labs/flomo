import { useTranslations } from "next-intl";
import { PosterCard } from "@/components/catalog/poster-card";
import { LibraryProgress } from "@/components/catalog/library-progress";
import type { LibraryItem } from "@/domain/library/ports";
import { progressTone } from "@/domain/library/progress-tone";

// Cartão de um título da biblioteca, usado na Biblioteca e na prévia do Perfil.
// Em listas que misturam situações, `showStatus` mostra a situação da série e
// `showSeen` mostra "Visto" ou "Não visto" no filme; numa sub-lista o nome dela
// já diz isso.
export function LibraryCard({
  item,
  showStatus = false,
  showSeen = false,
}: {
  item: LibraryItem;
  showStatus?: boolean;
  showSeen?: boolean;
}) {
  const t = useTranslations();
  const { progress } = item;
  const hasBar = progress !== null && progress.released > 0;
  const count = hasBar
    ? t("LibraryPage.progress", {
        watched: progress.watched,
        released: progress.released,
      })
    : undefined;
  return (
    <PosterCard
      href={`/titulo/${item.titleId}`}
      posterPath={item.posterPath}
      posterAlt={t("Title.poster", { title: item.title })}
      title={item.title}
      titleLines={1}
      hint={count}
      overlay={
        hasBar ? (
          <LibraryProgress
            overlay
            value={progress.watched}
            max={progress.released}
            tone={progressTone(
              item.status,
              item.seriesEnded,
              progress.watched >= progress.released,
            )}
            label={t("LibraryPage.progressLabelCount", {
              title: item.title,
              count: count ?? "",
            })}
          />
        ) : null
      }
    >
      <LibraryCaption
        item={item}
        showStatus={showStatus}
        showSeen={showSeen}
        showCount={false}
      />
    </PosterCard>
  );
}

// Linha de apoio do cartão e da linha da lista: contagem de episódios nas
// séries (`showCount`; o cartão a tira porque a barra dentro do pôster já mostra
// o andamento e a contagem vai no tooltip e no rótulo da barra) e, quando a
// lista mistura situações, a situação do título.
export function LibraryCaption({
  item,
  showStatus,
  showSeen,
  showCount = true,
}: {
  item: LibraryItem;
  showStatus: boolean;
  showSeen: boolean;
  showCount?: boolean;
}) {
  const t = useTranslations("LibraryPage");
  const { progress } = item;
  const parts: string[] = [];
  // Onde a pessoa parou (#1228).
  if (item.next) {
    parts.push(
      t("position", {
        season: item.next.seasonNumber,
        episode: item.next.episodeNumber,
      }),
    );
  }
  if (progress && (showCount || progress.released === 0)) {
    parts.push(
      progress.released > 0
        ? t("progress", {
            watched: progress.watched,
            released: progress.released,
          })
        : t("noEpisodes"),
    );
  }
  if (showStatus && item.mediaType === "tv")
    parts.push(t(`status.${item.status}`));
  if (item.mediaType === "movie") {
    if (!showSeen) parts.push(t("movie"));
    else parts.push(item.status === "watched" ? t("seen") : t("notSeen"));
  }
  if (parts.length === 0) return null;
  return (
    <span className="text-xs text-muted-foreground">{parts.join(" · ")}</span>
  );
}
