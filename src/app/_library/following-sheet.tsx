"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  CommentForm,
  type CommentFormLabels,
} from "@/app/_comments/comment-form";
import { FOCUS_PARAM } from "@/app/_comments/focus-param";
import { loadReactionPanel } from "@/app/_reactions/panel-actions";
import type { ReactionPanelData } from "@/app/_reactions/panel-data";
import {
  ReactionsPanel,
  type ReactionsPanelLabels,
} from "@/app/_reactions/reactions-panel";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/icon";
import { EpisodeStillBackdrop } from "@/components/episode/episode-still-backdrop";
import { Skeleton } from "@/components/ui/skeleton";
import { watchDateLabel } from "@/lib/watch-date-label";
import { useResizeAnimation } from "./use-resize-animation";
import {
  RatingControl,
  type RatingControlLabels,
} from "@/app/_ratings/rating-control";
import { ComparisonButton } from "@/app/_ratings/comparison-button";
import { RatingCard } from "@/app/_ratings/rating-card";
import {
  ComparisonFlow,
  type ComparisonLabels,
} from "@/app/_ratings/comparison-flow";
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
  comparisonEpisode: ComparisonLabels;
  comparisonMovie: ComparisonLabels;
  noOverview: string;
  openEpisode: string;
  openTitle: string;
  close: string;
  loadFailed: string;
  reactions: ReactionsPanelLabels;
  comment: CommentFormLabels;
  writeComment: string;
  viewComment: string;
  commentPublished: string;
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
      {/* A largura vem do conteúdo, que cresce ao marcar (#788). */}
      <DialogContent className="group/sheet transition-none! sm:w-fit sm:max-w-none!">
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
  // `undefined` enquanto carrega, `null` se não deu para ler. Lido já na
  // abertura, para nada chegar depois que a folha cresce.
  const [panel, setPanel] = useState<ReactionPanelData | null | undefined>();
  // Muda ao desmarcar: o servidor apaga as reações e o painel é relido.
  const [panelVersion, setPanelVersion] = useState(0);
  const [marking, setMarking] = useState(false);
  const [composing, setComposing] = useState(false);
  const { ref, capture } = useResizeAnimation();
  // Subtela aberta no lugar do corpo (trocar a data, registros, confirmar).
  const [sub, setSub] = useState<SheetSubview | "compare" | null>(null);

  const target =
    row.mark.kind === "episode"
      ? { episodeId: row.mark.episodeId }
      : { titleId: row.mark.titleId };

  // Lê o estado do item: na abertura e depois de cada mudança feita aqui
  // (marcar, desmarcar, data, nota), já que a folha não é parte da página.
  // Respostas fora de ordem (marcar e logo avaliar) não valem: só a última
  // leitura iniciada atualiza a tela.
  const latestRefresh = useRef(0);
  const wasWatched = useRef(false);
  function refresh() {
    const id = ++latestRefresh.current;
    return loadFollowingSheetDetails(target)
      .then((result) => {
        if (id !== latestRefresh.current) return;
        capture();
        setDetails((current) => result ?? current);
        if (!result) return;
        // Desmarcado: as reações foram apagadas; a folha volta a encolher.
        if (wasWatched.current && !result.watched) {
          setSub(null);
          setComposing(false);
          setPanelVersion((v) => v + 1);
        }
        wasWatched.current = result.watched !== null;
      })
      .catch(() => {})
      .finally(() => {
        setLoaded(true);
        if (id === latestRefresh.current) setMarking(false);
      });
  }

  useEffect(() => {
    void refresh();
    // `target` vem de `row`, que não muda enquanto a folha está aberta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    const apply = (data: ReactionPanelData | null) => {
      if (cancelled) return;
      capture();
      setPanel(data);
    };
    loadReactionPanel(target)
      .then(apply)
      .catch(() => apply(null));
    return () => {
      cancelled = true;
    };
    // `target` não muda enquanto a folha está aberta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelVersion]);

  // Ao tocar em marcar, a folha já se mostra como vista (volta se falhar).
  const watched =
    details?.watched ??
    (marking
      ? {
          eventId: "",
          dateLabel: watchDateLabel(new Date(), "day"),
          records: [],
        }
      : null);
  const isWatched = watched !== null;
  // Só com o painel lido a folha abre a segunda coluna.
  const wide = isWatched && Boolean(panel);

  // "No dia em que foi ao ar/do lançamento" só aparece com a data no catálogo.
  const watchLabels = {
    ...(row.mark.kind === "episode" ? labels.watchEpisode : labels.watchMovie),
    airDate: details?.releaseDate
      ? (row.mark.kind === "episode" ? labels.watchEpisode : labels.watchMovie)
          .airDate
      : undefined,
  };

  function openSubview(view: SheetSubview | "compare") {
    capture();
    setSub(view);
  }

  function leaveSubview() {
    capture();
    setSub(null);
  }

  const targetId =
    row.mark.kind === "episode" ? row.mark.episodeId : row.mark.titleId;
  const comparisonLabels =
    row.mark.kind === "episode"
      ? labels.comparisonEpisode
      : labels.comparisonMovie;

  const subview =
    sub === "compare" ? (
      <ComparisonFlow
        target={target}
        starLabels={labels.rating.stars}
        labels={comparisonLabels}
        backLabel={watchLabels.back}
        onLeave={leaveSubview}
        onSaved={() => {
          leaveSubview();
          void refresh();
        }}
      />
    ) : sub && details && watched ? (
      <FollowingSheetSubview
        view={sub}
        kind={row.mark.kind}
        targetId={targetId}
        watched={watched}
        today={details.today}
        releaseDate={details.releaseDate}
        labels={watchLabels}
        onLeave={leaveSubview}
        onChanged={() => void refresh()}
      />
    ) : null;

  const commentHref = details?.myCommentId
    ? `${row.episodeHref ?? row.href}?${FOCUS_PARAM}=${details.myCommentId}`
    : null;

  // A largura de cada coluna é fixa nos dois tamanhos, para o texto não
  // quebrar de outro jeito enquanto a folha cresce. O corpo principal fica
  // montado atrás das subtelas, para nada ser recarregado na volta.
  return (
    <div
      ref={ref}
      className={cn(
        "flex min-h-0 flex-1 flex-col [--col:calc((min(48rem,100vw-2rem)-3rem)/2)]",
        wide
          ? "sm:w-[calc(var(--col)*2+3rem)]"
          : "sm:w-[calc(var(--col)+2rem)]",
      )}
    >
      {subview}
      {/* Cabeçalho como o da tela de episódio: o frame ao fundo, com o véu na
          cor da superfície, e o texto por cima (o "x" fica sempre no canto superior direito da folha: o
          `DialogHeader` não o desenha aqui). Filme e episódio sem frame ficam sem imagem. */}
      {subview ? null : (
        <DialogHeader
          className="relative min-h-40 content-end overflow-hidden px-4! pt-12! pb-4!"
          showCloseButton={false}
        >
          {/* A grade do `DialogHeader` prenderia a imagem dentro do
              respiro; sem coluna definida ela cobre o cabeçalho todo. */}
          <div aria-hidden className="absolute inset-0 col-auto!">
            <EpisodeStillBackdrop path={details?.stillPath ?? null} />
          </div>
          <DialogTitle className="relative text-page-title">
            {row.position ?? row.title}
          </DialogTitle>
          {row.position ? (
            <DialogDescription className="relative">
              {row.title}
            </DialogDescription>
          ) : null}
          {row.episodeName ? (
            <DialogDescription className="relative text-base">
              {row.episodeName}
            </DialogDescription>
          ) : null}
        </DialogHeader>
      )}
      <div className={subview ? "hidden" : "contents"}>
        <DialogBody className="relative flex min-w-0 items-start gap-4 pt-4 group-data-resizing/sheet:overflow-hidden">
          <div className="flex w-full min-w-0 shrink-0 flex-col gap-4 sm:w-(--col)">
            {!loaded ? (
              <div className="flex flex-col gap-2" aria-hidden>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            ) : (
              <p
                className={
                  details?.overview ? undefined : "text-muted-foreground"
                }
              >
                {details
                  ? (details.overview ?? labels.noOverview)
                  : labels.loadFailed}
              </p>
            )}
            {details ? (
              <>
                {/* Os mesmos controles da tela do episódio: o botão de marcar
                    (que depois de visto abre desmarcar, ver de novo e as
                    datas) e a nota. */}
                <SheetWatchControl
                  kind={row.mark.kind}
                  targetId={targetId}
                  watched={watched}
                  labels={watchLabels}
                  marking={marking}
                  onMarking={(value) => {
                    capture();
                    setMarking(value);
                  }}
                  onOpen={openSubview}
                  onChanged={() => void refresh()}
                />
                {isWatched ? (
                  // Só responde ao toque com a marcação confirmada.
                  <div
                    inert={marking}
                    className="animate-in duration-slow fade-in-0 motion-reduce:animate-none"
                  >
                    <RatingCard title={labels.rating.stars.group}>
                      <RatingControl
                        layout="page"
                        target={target}
                        value={details.rating}
                        canRate
                        labels={labels.rating}
                        onChanged={() => void refresh()}
                      />
                      <div className="flex basis-full gap-2">
                        <ComparisonButton
                          label={comparisonLabels.trigger}
                          className="flex-1"
                          onClick={() => openSubview("compare")}
                        />
                        {commentHref && !composing ? (
                          <Button
                            variant="outline"
                            size="lg"
                            className="flex-1"
                            nativeButton={false}
                            render={<Link href={commentHref} />}
                          >
                            <Icon
                              name="chatbubble"
                              className="size-4.5 text-accent-text"
                            />
                            {labels.viewComment}
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="lg"
                            className="flex-1"
                            aria-expanded={composing}
                            onClick={() => {
                              capture();
                              setComposing(!composing);
                            }}
                          >
                            <Icon
                              name="chatbubble"
                              className="size-4.5 text-accent-text"
                            />
                            {labels.writeComment}
                          </Button>
                        )}
                      </div>
                      {composing ? (
                        <div className="basis-full">
                          <CommentForm
                            target={
                              row.mark.kind === "episode"
                                ? {
                                    titleId: row.titleId,
                                    episodeId: row.mark.episodeId,
                                  }
                                : { titleId: row.titleId }
                            }
                            labels={labels.comment}
                            initialSpoilers={row.mark.kind === "episode"}
                            autoFocus
                            onCancel={() => {
                              capture();
                              setComposing(false);
                            }}
                            onDone={() => {
                              toast.success(labels.commentPublished);
                              capture();
                              setComposing(false);
                              void refresh();
                            }}
                          />
                        </div>
                      ) : null}
                    </RatingCard>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
          {/* Já montada antes de marcar (fora do fluxo e invisível), para
              elenco e fotos estarem prontos quando aparecer. */}
          {panel ? (
            <div
              className={cn(
                "shrink-0 overflow-hidden transition-[width,opacity,visibility] duration-slow motion-reduce:transition-none",
                // O corte (para a largura animar) ganha 4px de cada lado, para
                // não comer o contorno dos itens escolhidos ou em foco.
                wide
                  ? "-mx-1 w-[calc(var(--col)+0.5rem)]"
                  : "invisible absolute top-4 bottom-4 left-[calc(var(--col)+2rem)] w-0 opacity-0",
              )}
              inert={!wide || marking}
            >
              <div className="w-[calc(var(--col)+0.5rem)] px-1">
                <ReactionsPanel
                  key={panelVersion}
                  compact
                  target={target}
                  candidates={panel.candidates}
                  initialReactions={panel.reactions}
                  initialVoteId={panel.voteId}
                  initialReactionCounts={panel.reactionCounts}
                  initialVoteCounts={panel.voteCounts}
                  labels={labels.reactions}
                />
              </div>
            </div>
          ) : null}
        </DialogBody>
      </div>
      {/* Rodapé só com botões em pílula: contorno, e um único rosa (a ação
          principal: o episódio, ou o título no filme). Padrão de mercado
          (HIG da Apple, Material): a ação à parte (ir ao título) fica na
          borda esquerda e o par Fechar + ação principal na direita, com a
          principal no canto. */}
      {subview ? null : (
        <DialogFooter className="flex-row flex-wrap items-center justify-between gap-2 p-3!">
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
      )}
    </div>
  );
}
