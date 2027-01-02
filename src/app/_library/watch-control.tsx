"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import type { MarkWatchDateInput } from "@/contracts/library";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogBody,
} from "@/components/ui/dialog";
import {
  changeWatchDate,
  markEpisode,
  markMovie,
  recordEpisodeAgain,
  recordMovieAgain,
  removeWatchRecord,
  unmarkEpisode,
  unmarkMovie,
  type LibraryActionResult,
} from "./actions";
import { formatDayValue } from "@/lib/watch-date-shortcuts";
import { WatchCircleButton } from "./watch-circle-button";
import { watchedLabel } from "./watched-label";
import { WatchRecordsDialog } from "./watch-records-dialog";

export type WatchControlLabels = {
  markWatched: string;
  markOnlyThis: string;
  // "Marcar este e os N anteriores", já com o número de anteriores.
  markWithPrevious: string;
  previousTitle: string;
  // "Você tem N episódios não vistos antes deste.", já com o número.
  previousDescription: string;
  cancel: string;
  watchAgain: string;
  // Pergunta do diálogo que o check abre num episódio já visto.
  watchedChoice: string;
  back: string;
  done: string;
  editRecord: string;
  // Tela do episódio: "Trocar a data assistida".
  changeDate: string;
  // Tela do episódio: "Registro de datas assistidas" (abre a lista).
  historyOption: string;
  // Explica a lista de registros ("Edite a data ou apague um registro.").
  historyHint: string;
  history: string;
  deleteRecord: string;
  deleteRecordConfirm: string;
  watched: string;
  // Na linha do episódio: "Assistido em {date}", com o "{date}" trocado no
  // cliente.
  watchedOn: string;
  // Com a contagem; o "{count}" é trocado no cliente (`watchedLabel`).
  watchedTimes: string;
  watchedTimesSpoken: string;
  unmark: string;
  unmarkConfirm: string;
  today: string;
  noDate: string;
  pickDate: string;
  // "No dia em que foi ao ar" (episódio) ou "No dia do lançamento" (filme).
  // Ausente = o catálogo não tem a data e a opção não aparece.
  airDate?: string;
  yesterday: string;
  weekAgo: string;
  thisYear: string;
  beforeRelease: string;
  // "Data registrada: {date}": o "{date}" é trocado no cliente pela data.
  dateSaved: string;
  dateRemoved: string;
  failed: string;
};

type Props = {
  kind: "episode" | "movie";
  // Id do episódio ou do filme.
  targetId: string;
  // Ausente = ainda não visto. `dateLabel` já vem formatado.
  watched?: {
    eventId: string;
    dateLabel: string;
    // Todos os registros, do mais recente ao mais antigo.
    records: { eventId: string; dateLabel: string }[];
  };
  // Episódios anteriores ainda não vistos; com algum, marcar pergunta antes.
  previousUnwatched?: number;
  // AAAA-MM-DD de hoje, limite do seletor de data.
  today: string;
  // AAAA-MM-DD de lançamento (filme) ou exibição (episódio), para avisar de
  // data anterior.
  releaseDate?: string | null;
  labels: WatchControlLabels;
  // `page`: tela do episódio (#561), com o botão grande de marcar e, depois de
  // visto, o selo verde com a data e "Desmarcar" (os mesmos diálogos).
  layout?: "row" | "page";
  // Chamado depois de cada ação que deu certo. A folha dos Seguintes usa para
  // reler o estado, já que o que ela mostra não vem da página.
  onChanged?: () => void;
};

// Marcar com a data de hoje é o padrão (DEFAULT_WATCH_DATE no domínio); a
// data se tira ou se troca depois, sem sair da lista. No episódio o controle
// é o check em círculo e "Assistido em {data}" em texto, que abre os
// registros. O pai é a grade da linha do episódio: o check na última coluna e
// a data na segunda linha. No filme, botões de texto.
export function WatchControl({
  kind,
  targetId,
  watched,
  previousUnwatched = 0,
  today,
  releaseDate,
  labels,
  layout = "row",
  onChanged,
}: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // Diálogo "só este ou também os anteriores" aberto.
  const [askPrevious, setAskPrevious] = useState(false);
  // Episódio já visto: o check abre "desmarcar, ver de novo ou cancelar".
  const [choosing, setChoosing] = useState(false);
  // Diálogo com todos os registros (editar a data, apagar).
  const [recordsOpen, setRecordsOpen] = useState(false);
  // Como o diálogo de registros abre: a lista, ou direto na troca da data do
  // registro mais recente (tela do episódio).
  const [recordsMode, setRecordsMode] = useState<"list" | "edit">("list");
  // Desmarcar o filme apaga dados: pede confirmação num diálogo.
  const [confirmingUnmark, setConfirmingUnmark] = useState(false);

  function run(
    action: () => Promise<LibraryActionResult>,
    onSuccess?: () => void,
  ) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) setError(result.error.message || labels.failed);
        else {
          onSuccess?.();
          onChanged?.();
        }
      } catch {
        setError(labels.failed);
      }
    });
  }

  const markThis = () =>
    run(() =>
      kind === "episode"
        ? markEpisode({ episodeId: targetId })
        : markMovie({ titleId: targetId }),
    );
  // Episódio com anteriores não vistos: pergunta antes de marcar.
  const mark = () => {
    if (kind === "episode" && previousUnwatched > 0) {
      setError(null);
      setAskPrevious(true);
    } else {
      markThis();
    }
  };
  const markWithPrevious = () => {
    setAskPrevious(false);
    run(() => markEpisode({ episodeId: targetId, includePrevious: true }));
  };
  const markOnlyThis = () => {
    setAskPrevious(false);
    markThis();
  };
  const watchAgain = () =>
    run(() =>
      kind === "episode"
        ? recordEpisodeAgain({ episodeId: targetId })
        : recordMovieAgain({ titleId: targetId }),
    );
  const unmark = () =>
    run(() =>
      kind === "episode"
        ? unmarkEpisode({ episodeId: targetId })
        : unmarkMovie({ titleId: targetId }),
    );
  // Depois de salvar, o aviso verde diz qual data ficou registrada.
  const setDate = (eventId: string, when: MarkWatchDateInput) =>
    run(
      () => changeWatchDate({ eventId, when }),
      () => {
        const day =
          when.kind === "now"
            ? today
            : when.kind === "airDate"
              ? releaseDate
              : when.kind === "date"
                ? when.value
                : null;
        toast.success(
          day
            ? labels.dateSaved.replace("{date}", formatDayValue(day))
            : labels.dateRemoved,
        );
      },
    );

  const isEpisode = kind === "episode";
  const showBody = !isEpisode || watched !== undefined || error !== null;

  const pageLayout = layout === "page";
  const seen = watched ? watchedLabel(labels, watched) : null;
  // Na linha do episódio e no botão grande: "Assistido em {data}"; sem data ou com repetição,
  // o mesmo texto das outras telas. O nome acessível não muda.
  const rowText =
    watched && watched.records.length < 2 && /\d/.test(watched.dateLabel)
      ? labels.watchedOn.replace("{date}", watched.dateLabel)
      : seen?.text;

  return (
    <>
      {pageLayout ? (
        <div className="flex flex-col gap-2">
          {seen ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                aria-label={seen.spoken}
                disabled={pending}
                onClick={() => setChoosing(true)}
                className="h-12! min-w-0 flex-1 gap-2 bg-success/12! px-2 text-sm leading-tight whitespace-normal font-bold text-success-text hover:bg-success/20!"
              >
                {/* Ícone e texto lado a lado, cada um centrado na altura. Em
                    telas muito estreitas o texto quebra em duas linhas e o
                    ícone sai, para não ficar solto na ponta do botão. */}
                <Icon
                  name="check"
                  className="size-5 shrink-0 animate-confirm max-[359px]:hidden"
                />
                <span className="min-w-0 text-balance">{rowText}</span>
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              size="lg"
              disabled={pending}
              onClick={mark}
              className="h-12! w-full gap-2 px-4 text-base font-bold shadow-elevation-1 sm:px-8"
            >
              <Icon name="check" className="size-5" />
              {labels.markWatched}
            </Button>
          )}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      ) : isEpisode ? (
        <WatchCircleButton
          size="icon"
          label={watched ? labels.unmark : labels.markWatched}
          watched={Boolean(watched)}
          animateCheck
          disabled={pending}
          onClick={watched ? () => setChoosing(true) : mark}
          className="col-start-3 row-span-2 row-start-1 self-center"
        />
      ) : null}
      {showBody && isEpisode && !pageLayout ? (
        <div className="col-start-2 row-start-2 min-w-0 justify-self-start">
          {seen ? (
            <button
              type="button"
              aria-label={seen.spoken ?? seen.text}
              title={labels.history}
              disabled={pending}
              onClick={() => setRecordsOpen(true)}
              className="relative rounded-field text-left text-xs text-muted-foreground outline-none before:absolute before:-inset-x-1.5 before:-inset-y-3.5 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
            >
              {rowText}
            </button>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
      {!isEpisode && !pageLayout ? (
        <div className="flex flex-col gap-2">
          {seen ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                aria-label={seen.spoken}
                title={labels.history}
                disabled={pending}
                onClick={() => setRecordsOpen(true)}
                className="rounded-full px-4"
              >
                {seen.text}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                disabled={pending}
                onClick={() => setConfirmingUnmark(true)}
              >
                {labels.unmark}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                disabled={pending}
                onClick={watchAgain}
              >
                {labels.watchAgain}
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                disabled={pending}
                onClick={mark}
              >
                {labels.markWatched}
              </Button>
            </div>
          )}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
      {watched ? (
        <WatchRecordsDialog
          key={recordsMode}
          startEditing={
            recordsMode === "edit" ? watched.records[0]?.eventId : undefined
          }
          open={recordsOpen}
          onOpenChange={setRecordsOpen}
          records={watched.records}
          today={today}
          releaseDate={releaseDate}
          pending={pending}
          labels={labels}
          onBack={pageLayout ? () => setChoosing(true) : undefined}
          onSetDate={setDate}
          onDelete={(eventId) => run(() => removeWatchRecord({ eventId }))}
        />
      ) : null}
      <Dialog open={choosing} onOpenChange={setChoosing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{labels.watched}</DialogTitle>
            <DialogDescription>{labels.watchedChoice}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div className="flex flex-col gap-2">
              {pageLayout ? (
                <Button
                  type="button"
                  className="rounded-full"
                  disabled={pending}
                  onClick={() => {
                    setChoosing(false);
                    setRecordsMode("edit");
                    setRecordsOpen(true);
                  }}
                >
                  {labels.changeDate}
                </Button>
              ) : null}
              {pageLayout ? (
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                  disabled={pending}
                  onClick={() => {
                    setChoosing(false);
                    setRecordsMode("list");
                    setRecordsOpen(true);
                  }}
                >
                  {labels.historyOption}
                </Button>
              ) : null}
              <Button
                type="button"
                variant={pageLayout ? "outline" : "default"}
                className="rounded-full"
                disabled={pending}
                onClick={() => {
                  setChoosing(false);
                  watchAgain();
                }}
              >
                {labels.watchAgain}
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="rounded-full"
                disabled={pending}
                onClick={() => {
                  setChoosing(false);
                  // O filme pede confirmação: a folha avisa das reações e do
                  // voto que saem junto.
                  if (isEpisode) unmark();
                  else setConfirmingUnmark(true);
                }}
              >
                {labels.unmark}
              </Button>
            </div>
          </DialogBody>
          <DialogFooter layout="confirm">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                />
              }
            >
              {labels.cancel}
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={askPrevious}
        onOpenChange={(open) => {
          if (!open) setAskPrevious(false);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{labels.previousTitle}</DialogTitle>
            <DialogDescription>{labels.previousDescription}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div className="flex flex-col gap-2">
              <Button
                type="button"
                className="rounded-full"
                disabled={pending}
                onClick={markWithPrevious}
              >
                {labels.markWithPrevious}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                disabled={pending}
                onClick={markOnlyThis}
              >
                {labels.markOnlyThis}
              </Button>
            </div>
          </DialogBody>
          <DialogFooter layout="confirm">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                />
              }
            >
              {labels.cancel}
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={confirmingUnmark} onOpenChange={setConfirmingUnmark}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{labels.unmark}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DialogDescription>{labels.unmarkConfirm}</DialogDescription>
          </DialogBody>
          <DialogFooter layout="confirm">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                />
              }
            >
              {labels.cancel}
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              className="rounded-full"
              disabled={pending}
              onClick={() => {
                setConfirmingUnmark(false);
                unmark();
              }}
            >
              {labels.unmark}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
