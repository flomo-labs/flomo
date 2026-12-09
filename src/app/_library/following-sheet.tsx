"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { loadReactionPanel } from "@/app/_reactions/panel-actions";
import type { ReactionPanelData } from "@/app/_reactions/panel-data";
import {
  ReactionsPanel,
  type ReactionsPanelLabels,
} from "@/app/_reactions/reactions-panel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EpisodeStillBackdrop } from "@/components/episode/episode-still-backdrop";
import { Skeleton } from "@/components/ui/skeleton";
import {
  RatingControl,
  type RatingControlLabels,
} from "@/app/_ratings/rating-control";
import { FollowingSheetSubview } from "./following-sheet-subviews";
import { SheetWatchControl, type SheetSubview } from "./following-sheet-watch";
import type { WatchControlLabels } from "./watch-control";
import type { FollowingRow } from "./following-list";
import {
  loadFollowingSheetDetails,
  type FollowingSheetDetails,
} from "./following-sheet-actions";

export type FollowingSheetLabels = {
  // Textos do botão de marcar (com datas e desmarcar) e da nota, os mesmos da
  // tela do episódio; filme e episódio têm frases diferentes.
  watchEpisode: WatchControlLabels;
  watchMovie: WatchControlLabels;
  rating: RatingControlLabels;
  noOverview: string;
  openEpisode: string;
  openTitle: string;
  close: string;
  loadFailed: string;
  reactions: ReactionsPanelLabels;
};

// Folha aberta ao tocar no cartão de um episódio ou filme dos Seguintes
// (#653): nome, sinopse e o botão de marcar como assistido. O item da fila
// nunca está visto; ao marcar por aqui aparecem as reações e o voto no
// personagem favorito (#615). O botão do cartão continua marcando direto.
// O estado vive aqui, não no cartão: depois de marcar a lista se atualiza e o
// cartão some, mas a folha continua aberta até a pessoa fechar.
export function FollowingSheet({
  row,
  labels,
  onClose,
}: {
  row: FollowingRow | null;
  labels: FollowingSheetLabels;
  onClose: () => void;
}) {
  return (
    <Dialog open={row !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-0 overflow-x-hidden p-0 sm:max-w-lg">
        {/* Remonta por item: nada do item anterior sobra ao abrir outro. */}
        {row ? <SheetBody key={row.titleId} row={row} labels={labels} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function SheetBody({
  row,
  labels,
}: {
  row: FollowingRow;
  labels: FollowingSheetLabels;
}) {
  const [details, setDetails] = useState<FollowingSheetDetails | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [panel, setPanel] = useState<ReactionPanelData | null>(null);
  // Subtela aberta no lugar do corpo (trocar a data, registros, confirmar).
  const [sub, setSub] = useState<SheetSubview | null>(null);

  const target =
    row.mark.kind === "episode"
      ? { episodeId: row.mark.episodeId }
      : { titleId: row.mark.titleId };

  // Lê o estado do item: na abertura e depois de cada mudança feita aqui
  // (marcar, desmarcar, data, nota), já que a folha não é parte da página.
  // Respostas fora de ordem (marcar e logo avaliar) não valem: só a última
  // leitura iniciada atualiza a tela.
  const latestRefresh = useRef(0);
  function refresh() {
    const id = ++latestRefresh.current;
    return loadFollowingSheetDetails(target)
      .then((result) => {
        if (id !== latestRefresh.current) return;
        setDetails((current) => result ?? current);
        // Desmarcado: o servidor apagou as reações; a próxima marcação relê.
        if (result && !result.watched) {
          setPanel(null);
          setSub(null);
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }

  useEffect(() => {
    void refresh();
    // `target` vem de `row`, que não muda enquanto a folha está aberta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reações e voto só existem com o item visto: aparecem ao marcar e somem ao
  // desmarcar (o servidor apaga as reações junto).
  const watched = details?.watched ?? null;
  const isWatched = watched !== null;
  useEffect(() => {
    if (!isWatched) return;
    let cancelled = false;
    loadReactionPanel(target)
      .then((data) => {
        if (!cancelled) setPanel(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // Só quando o item passa de não visto para visto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isWatched]);

  // "No dia em que foi ao ar/do lançamento" só aparece com a data no catálogo.
  const watchLabels = {
    ...(row.mark.kind === "episode" ? labels.watchEpisode : labels.watchMovie),
    airDate: details?.releaseDate
      ? (row.mark.kind === "episode" ? labels.watchEpisode : labels.watchMovie)
          .airDate
      : undefined,
  };

  if (sub && details && watched) {
    return (
      <FollowingSheetSubview
        view={sub}
        kind={row.mark.kind}
        targetId={
          row.mark.kind === "episode" ? row.mark.episodeId : row.mark.titleId
        }
        watched={watched}
        today={details.today}
        releaseDate={details.releaseDate}
        labels={watchLabels}
        onLeave={() => setSub(null)}
        onChanged={() => void refresh()}
      />
    );
  }

  return (
    <>
      {/* Cabeçalho como o da tela de episódio: o frame ao fundo, com o véu na
          cor da superfície, e o texto por cima (o "x" fica sempre no canto superior direito da folha: o
          `DialogHeader` não o desenha aqui). Filme e episódio sem frame ficam sem imagem. */}
      <div className="relative flex min-h-40 flex-col justify-end overflow-hidden p-4 pt-12">
        <EpisodeStillBackdrop path={details?.stillPath ?? null} />
        <DialogHeader className="relative" showCloseButton={false}>
          <DialogTitle className="text-page-title">
            {row.position ?? row.title}
          </DialogTitle>
          {row.position ? (
            <DialogDescription>{row.title}</DialogDescription>
          ) : null}
          {row.episodeName ? (
            <DialogDescription className="text-base">
              {row.episodeName}
            </DialogDescription>
          ) : null}
        </DialogHeader>
      </div>
      <div className="flex min-w-0 flex-col gap-4 p-4">
        {!loaded ? (
          <div className="flex flex-col gap-2" aria-hidden>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </div>
        ) : (
          <p
            className={details?.overview ? undefined : "text-muted-foreground"}
          >
            {details
              ? (details.overview ?? labels.noOverview)
              : labels.loadFailed}
          </p>
        )}
        {details ? (
          <>
            {/* Os mesmos controles da tela do episódio: o botão de marcar (que
                depois de visto abre desmarcar, ver de novo e as datas) e a
                nota. */}
            <SheetWatchControl
              kind={row.mark.kind}
              targetId={
                row.mark.kind === "episode"
                  ? row.mark.episodeId
                  : row.mark.titleId
              }
              watched={watched}
              labels={watchLabels}
              onOpen={setSub}
              onChanged={() => void refresh()}
            />
            {isWatched ? (
              <div className="flex justify-center">
                <RatingControl
                  layout="page"
                  target={target}
                  value={details.rating}
                  canRate
                  labels={labels.rating}
                  onChanged={() => void refresh()}
                />
              </div>
            ) : null}
            {isWatched && panel ? (
              <ReactionsPanel
                target={target}
                candidates={panel.candidates}
                initialReactions={panel.reactions}
                initialVoteId={panel.voteId}
                initialReactionCounts={panel.reactionCounts}
                initialVoteCounts={panel.voteCounts}
                labels={labels.reactions}
              />
            ) : null}
          </>
        ) : null}
      </div>
      {/* Rodapé só com botões em pílula: contorno, e um único rosa (a ação
          principal: o episódio, ou o título no filme). Padrão de mercado
          (HIG da Apple, Material): a ação à parte (ir ao título) fica na
          borda esquerda e o par Fechar + ação principal na direita, com a
          principal no canto. As margens negativas do `DialogFooter` são
          zeradas porque o conteúdo não tem padding. */}
      <DialogFooter className="mx-0! mb-0! flex-row flex-wrap items-center justify-between gap-2 p-3!">
        {row.episodeHref ? (
          <Button
            variant="outline"
            className="rounded-full"
            nativeButton={false}
            render={<Link href={row.href} />}
          >
            {labels.openTitle}
          </Button>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <DialogClose
            render={
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
              />
            }
          >
            {labels.close}
          </DialogClose>
          <Button
            className="rounded-full"
            nativeButton={false}
            render={<Link href={row.episodeHref ?? row.href} />}
          >
            {row.episodeHref ? labels.openEpisode : labels.openTitle}
          </Button>
        </div>
      </DialogFooter>
    </>
  );
}
