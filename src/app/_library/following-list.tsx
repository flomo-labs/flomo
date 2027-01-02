"use client";

import Link from "next/link";
import { type ComponentProps, type ReactNode, useState } from "react";
import { PosterRow } from "@/components/catalog/poster-row";
import { PosterRowGroup } from "@/components/catalog/poster-row-group";
import { PositionTag } from "@/components/catalog/position-tag";
import { EmptyState } from "@/components/empty-state";
import { FilterMenu } from "@/components/filter-menu";
import { PageHeader } from "@/components/page-header";
import { SectionHeader } from "@/components/section-header";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FollowingSheet, type FollowingSheetLabels } from "./following-sheet";
import { FollowingSections, type FollowingSection } from "./following-sections";
import { FOLLOWING_HEADER } from "./following-header";
import { NextUpCard } from "./next-up-card";
import { QueueTapTargets } from "./queue-tap-targets";
import { QuickMark, type QuickMarkTarget } from "./quick-mark";
import {
  UpcomingCalendar,
  type UpcomingCalendarLabels,
} from "./upcoming-calendar";
import { UpcomingList, type UpcomingLabels } from "./upcoming-list";

export const FOLLOWING_KINDS = ["both", "tv", "movie"] as const;
export type FollowingKind = (typeof FOLLOWING_KINDS)[number];

// Tudo já traduzido pelo servidor: o componente só desenha.
export type FollowingRow = {
  titleId: string;
  mediaType: "tv" | "movie";
  title: string;
  posterPath: string | null;
  posterAlt: string;
  // Imagem e duração ("50 min") do destaque.
  backdropPath: string | null;
  runtime: string | null;
  href: string;
  // Próximo episódio de uma série ("T2:E3" e o nome); nulos em filme.
  position: string | null;
  episodeName: string | null;
  // Tela do próximo episódio (#561); nulo em filme.
  episodeHref: string | null;
  // Andamento da temporada do próximo episódio (#1222); nulo em filme.
  season: { watched: number; released: number; label: string } | null;
  mark: QuickMarkTarget;
  markLabel: string;
  // Anúncio ao leitor de tela depois de marcar ("Série T2:E3 marcado como
  // assistido.").
  markedLabel: string;
};

export type FollowingLabels = {
  sections: ComponentProps<typeof FollowingSections>["labels"];
  upcoming: UpcomingLabels;
  calendar: UpcomingCalendarLabels;
  // Troca entre lista e calendário em "Em breve".
  views: { label: string; list: string; calendar: string };
  filters: string;
  kinds: Record<FollowingKind, string>;
  emptyFilter: string;
  markFailed: string;
  seeMore: string;
  queueTitle: string;
  movie: string;
  // Botão grande do destaque.
  markWatched: string;
  watched: string;
  // Folha aberta ao tocar no cartão (#653).
  sheet: FollowingSheetLabels;
};

// Linhas da fila por "página", sem contar o destaque. Além delas aparece a
// seguinte esmaecida, com "Ver mais" por cima.
const PAGE = 5;

// Quanto tempo a linha recém-marcada fica com o check antes de dar lugar ao
// próximo item.
const HOLD_MS = 600;

// Linha sendo marcada: a cópia de antes de marcar, a posição em que estava e
// se o carregamento já terminou (`done`: mostra o check).
type Held = { row: FollowingRow; index: number; done: boolean };

type SoonView = "list" | "calendar";

// Tela de Seguintes: o título, as seções "Para assistir" e "Em breve", em
// lista (`UpcomingList`) ou calendário (`UpcomingCalendar`). `fallback` ocupa o
// lugar da fila quando ela está vazia ou não pôde ser lida, sem esconder as
// seções. `notices` são os avisos entre o título e as seções.
//
// O primeiro item da fila vai no destaque (`NextUpCard`) e o resto em "Na
// fila", um grupo só: no computador, destaque à esquerda (fixo na rolagem) e
// fila à direita.
//
// Ao lado do título: na fila, o botão "Filtros" (`FilterMenu`, o mesmo da
// Biblioteca) com Tudo / Séries / Filmes; em "Em breve", a troca entre lista e
// calendário. A escolha do filtro vive só na tela (fora da URL, sem memória:
// reabrir volta para "Tudo").
//
// Ao marcar, a lista nova chega junto com a resposta: a série troca de
// episódio e sobe para o topo, o filme some. Para a pessoa ver que deu certo,
// o item marcado fica no mesmo lugar desde o clique (com o indicador),
// mostra o check por HOLD_MS quando o carregamento termina e só então a lista
// segue.
//
// A fila mostra uma página por vez (PAGE) e "Ver mais" acrescenta outra.
export function FollowingList({
  title,
  notices,
  rows,
  today,
  labels,
  fallback,
}: {
  // O dia de hoje (AAAA-MM-DD) no fuso do catálogo.
  today: string;
  title: string;
  notices?: ReactNode;
  rows: FollowingRow[];
  fallback: ReactNode;
  labels: FollowingLabels;
}) {
  const [section, setSection] = useState<FollowingSection>("queue");
  // Estado da fila em que cada visão de "Em breve" foi aberta (lista e
  // calendário). Enquanto a fila for a mesma, a visão fica montada (escondida)
  // e voltar a ela não pede os dados de novo. Marcar algo muda a fila, e a
  // visão recomeça quando aparece, mesmo que já esteja na tela.
  const queueKey = rows.map((r) => `${r.titleId}${r.position ?? ""}`).join();
  const [view, setView] = useState<SoonView>("list");
  const [listKey, setListKey] = useState<string | null>(null);
  const [calendarKey, setCalendarKey] = useState<string | null>(null);
  if (section === "soon") {
    if (view === "list" && listKey !== queueKey) setListKey(queueKey);
    if (view === "calendar" && calendarKey !== queueKey) {
      setCalendarKey(queueKey);
    }
  }
  const [kind, setKind] = useState<FollowingKind>("both");
  const [pages, setPages] = useState(1);
  // O que acabou de ser marcado, para o leitor de tela. Fica na lista, não no
  // botão: a linha marcada troca pelo próximo item ou some.
  const [announcement, setAnnouncement] = useState("");
  const [held, setHeld] = useState<Held[]>([]);
  // Item cuja folha está aberta: uma cópia, porque depois de marcar a linha sai
  // da lista e a folha continua aberta.
  const [sheetRow, setSheetRow] = useState<FollowingRow | null>(null);

  const release = (titleId: string) =>
    setHeld((current) => current.filter((h) => h.row.titleId !== titleId));

  function start(row: FollowingRow, index: number) {
    setHeld((current) => [
      ...current.filter((h) => h.row.titleId !== row.titleId),
      { row, index, done: false },
    ]);
  }

  function marked(row: FollowingRow) {
    setAnnouncement(row.markedLabel);
    setHeld((current) =>
      current.map((h) =>
        h.row.titleId === row.titleId ? { ...h, done: true } : h,
      ),
    );
    setTimeout(() => release(row.titleId), HOLD_MS);
  }

  const inKind = (r: FollowingRow) => kind === "both" || r.mediaType === kind;
  // A linha nova de um título segurado não aparece: no lugar dela, a cópia
  // segurada, na posição em que estava.
  const heldIds = new Set(held.map((h) => h.row.titleId));
  const shown = rows.filter((r) => inKind(r) && !heldIds.has(r.titleId));
  for (const h of [...held].sort((a, b) => a.index - b.index)) {
    if (inKind(h.row)) {
      shown.splice(Math.min(h.index, shown.length), 0, h.row);
    }
  }
  const [first, ...queue] = shown;
  const pageEnd = PAGE * pages;
  const rendered = queue.slice(0, pageEnd + 1);
  const showMore = () => setPages((current) => current + 1);
  // Fila sem nada para mostrar: nem itens novos nem um recém-marcado.
  const noQueue = rows.length === 0 && held.length === 0;

  // `index` é a posição na fila inteira: o destaque é o 0.
  const mark = (row: FollowingRow, index: number, highlight = false) => (
    <QuickMark
      target={row.mark}
      label={
        highlight
          ? `${labels.markWatched}: ${[row.title, row.position].filter(Boolean).join(" ")}`
          : row.markLabel
      }
      text={
        highlight
          ? { idle: labels.markWatched, done: labels.watched }
          : undefined
      }
      failed={labels.markFailed}
      done={held.some((h) => h.row.titleId === row.titleId && h.done)}
      onStart={() => start(row, index)}
      onMarked={() => marked(row)}
      onFailed={() => release(row.titleId)}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <PageHeader
        className={FOLLOWING_HEADER}
        title={title}
        action={
          section === "soon" ? (
            <SegmentedControl<SoonView>
              value={view}
              onChange={setView}
              ariaLabel={labels.views.label}
              options={[
                // Por extenso: só com ícones, não se sabia o que trocava.
                { value: "list", label: labels.views.list, narrowIcon: "list" },
                {
                  value: "calendar",
                  label: labels.views.calendar,
                  narrowIcon: "calendar",
                },
              ]}
            />
          ) : noQueue ? null : (
            <FilterMenu
              label={labels.filters}
              count={kind !== "both" ? 1 : 0}
              groups={[
                {
                  value: kind,
                  onChange: (next) => {
                    setKind(next as FollowingKind);
                    setPages(1);
                    // O destaque pode mudar de lugar: nada fica segurado.
                    setHeld([]);
                  },
                  options: FOLLOWING_KINDS.map((k) => ({
                    value: k,
                    label: labels.kinds[k],
                  })),
                },
              ]}
            />
          )
        }
      />
      {notices}
      <div className="md:w-90">
        <FollowingSections
          value={section}
          onChange={setSection}
          labels={labels.sections}
        />
      </div>
      {listKey === queueKey ? (
        <div hidden={section !== "soon" || view !== "list"}>
          <UpcomingList key={listKey} labels={labels.upcoming} />
        </div>
      ) : null}
      {calendarKey === queueKey ? (
        <div hidden={section !== "soon" || view !== "calendar"}>
          <UpcomingCalendar
            key={calendarKey}
            today={today}
            labels={labels.calendar}
          />
        </div>
      ) : null}
      {section === "soon" ? null : noQueue ? (
        fallback
      ) : !first ? (
        <EmptyState title={labels.emptyFilter} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:gap-6">
          {/* No computador o destaque fica parado abaixo do cabeçalho
              flutuante enquanto a fila ao lado rola. */}
          <div className="md:sticky md:top-20">
            <NextUpCard
              key={first.titleId}
              row={first}
              movieLabel={labels.movie}
              onOpen={() => setSheetRow(first)}
              action={mark(first, 0, true)}
            />
          </div>
          {queue.length > 0 ? (
            <section className="flex flex-col gap-3">
              <SectionHeader title={labels.queueTitle} />
              <PosterRowGroup>
                {rendered.map((row, index) => {
                  // Linha esmaecida sob o "Ver mais": não recebe clique nem
                  // hover.
                  const preview = index === pageEnd;
                  return (
                    <li
                      key={row.titleId}
                      className={cn(
                        "group/card",
                        preview && "pointer-events-none",
                      )}
                    >
                      {/* Esmaecido e desfocado; o "Ver mais" fica fora deste
                          bloco e continua nítido. */}
                      <div className={cn(preview && "opacity-40 blur-xs")}>
                        <PosterRow
                          posterPath={row.posterPath}
                          posterAlt={row.posterAlt}
                          size="sm"
                          posterHref={row.href}
                          centered
                          plain
                          trailing={
                            <div className="relative z-10">
                              {mark(row, index + 1)}
                            </div>
                          }
                        >
                          <QueueTapTargets
                            row={row}
                            onOpen={() => setSheetRow(row)}
                          />
                          {/* O nome e o pôster levam à página do título e são
                              o único destaque no hover (um acende o outro). */}
                          <Link
                            href={row.href}
                            prefetch={false}
                            data-title-link
                            className="relative z-10 w-fit max-w-full truncate font-semibold group-has-[[data-title-link]:hover]/card:text-accent-text"
                          >
                            {row.title}
                          </Link>
                          <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                            {row.position ? (
                              <PositionTag>{row.position}</PositionTag>
                            ) : null}
                            <span className="truncate">
                              {row.position ? row.episodeName : labels.movie}
                            </span>
                          </div>
                        </PosterRow>
                      </div>
                      {preview ? (
                        <div className="pointer-events-auto absolute inset-0 z-20 flex items-center justify-center">
                          <SeeMore label={labels.seeMore} onClick={showMore} />
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </PosterRowGroup>
            </section>
          ) : null}
        </div>
      )}
      <FollowingSheet
        row={sheetRow}
        labels={labels.sheet}
        onClose={() => setSheetRow(null)}
      />
    </div>
  );
}

// "Ver mais" em magenta, por cima da linha esmaecida.
function SeeMore({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      className="rounded-full px-5 shadow-elevation-1"
      onClick={onClick}
    >
      {label}
    </Button>
  );
}
