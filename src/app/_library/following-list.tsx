"use client";

import Link from "next/link";
import { type ComponentProps, type ReactNode, useState } from "react";
import { PosterRow } from "@/components/catalog/poster-row";
import { PositionTag } from "@/components/catalog/position-tag";
import { EmptyState } from "@/components/empty-state";
import { FilterMenu } from "@/components/filter-menu";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FollowingSheet, type FollowingSheetLabels } from "./following-sheet";
import { FollowingSections, type FollowingSection } from "./following-sections";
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
  href: string;
  // Próximo episódio de uma série ("T2:E3" e o nome); nulos em filme.
  position: string | null;
  episodeName: string | null;
  // Tela do próximo episódio (#561); nulo em filme.
  episodeHref: string | null;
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
  // Folha aberta ao tocar no cartão (#653).
  sheet: FollowingSheetLabels;
};

// Itens por "página": 5 no celular (uma coluna) e 10 no desktop (duas colunas
// de 5). Além deles aparece a linha seguinte esmaecida, com "Ver mais" por
// cima: 1 item no celular, 2 no desktop.
const MOBILE_PAGE = 5;
const DESKTOP_PAGE = 10;

// Quanto tempo a linha recém-marcada fica com o check antes de dar lugar ao
// próximo item.
const HOLD_MS = 600;

// Linha sendo marcada: a cópia de antes de marcar, a posição em que estava e
// se o carregamento já terminou (`done`: mostra o check).
type Held = { row: FollowingRow; index: number; done: boolean };

type SoonView = "list" | "calendar";

// Tela de Seguintes: as seções "Para assistir" (a fila) e "Em breve", em lista
// (`UpcomingList`) ou calendário (`UpcomingCalendar`). `fallback` ocupa o lugar da fila quando ela está vazia ou
// não pôde ser lida, sem esconder as seções.
//
// Na fila, o botão "Filtros" (`FilterMenu`, o mesmo da
// Biblioteca) com Tudo / Séries / Filmes, à direita das seções. A escolha vive só na tela (fora da
// URL, sem memória: reabrir volta para "Tudo").
//
// Ao marcar, a lista nova chega junto com a resposta: a série troca de
// episódio e sobe para o topo, o filme some. Para a pessoa ver que deu certo,
// a linha marcada fica no mesmo lugar desde o clique (com o indicador),
// mostra o check por HOLD_MS quando o carregamento termina e só então a lista
// segue.
//
// A lista mostra uma página por vez (MOBILE_PAGE / DESKTOP_PAGE) e "Ver mais"
// acrescenta outra. Celular e desktop se resolvem só com CSS (`max-md:` /
// `md:`), sem detectar a tela por JavaScript: nada pisca ao carregar.
export function FollowingList({
  rows,
  today,
  labels,
  fallback,
}: {
  // O dia de hoje (AAAA-MM-DD) no fuso do catálogo.
  today: string;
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
  // Até onde vai cada tela; o item seguinte (celular) ou a linha seguinte
  // (desktop) aparece esmaecida, com "Ver mais".
  const mobileEnd = MOBILE_PAGE * pages;
  const desktopEnd = DESKTOP_PAGE * pages;
  const rendered = shown.slice(0, desktopEnd + 2);
  const showMore = () => setPages((current) => current + 1);
  // Fila sem nada para mostrar: nem itens novos nem um recém-marcado.
  const noQueue = rows.length === 0 && held.length === 0;

  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FollowingSections
          value={section}
          onChange={setSection}
          labels={labels.sections}
        />
        {/* O filtro e a troca de visão ocupam a mesma célula: o filtro, mais
            alto, fica invisível em "Em breve" e o controle não sobe. */}
        <div className="grid items-center justify-items-end *:col-start-1 *:row-start-1">
          {noQueue ? null : (
            <div className={cn(section === "soon" && "invisible")}>
              <FilterMenu
                label={labels.filters}
                count={kind !== "both" ? 1 : 0}
                groups={[
                  {
                    value: kind,
                    onChange: (next) => {
                      setKind(next as FollowingKind);
                      setPages(1);
                    },
                    options: FOLLOWING_KINDS.map((k) => ({
                      value: k,
                      label: labels.kinds[k],
                    })),
                  },
                ]}
              />
            </div>
          )}
          {section === "soon" ? (
            <SegmentedControl<SoonView>
              value={view}
              onChange={setView}
              ariaLabel={labels.views.label}
              options={[
                { value: "list", label: labels.views.list, icon: "list" },
                {
                  value: "calendar",
                  label: labels.views.calendar,
                  icon: "calendar",
                },
              ]}
            />
          ) : null}
        </div>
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
      ) : shown.length === 0 ? (
        <EmptyState title={labels.emptyFilter} />
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
          {rendered.map((row, index) => {
            // Item esmaecido sob o "Ver mais": o seguinte no celular, os da
            // linha seguinte no desktop. Não recebe clique nem hover.
            const mobilePreview = index === mobileEnd;
            const desktopPreview = index >= desktopEnd;
            return (
              <li
                key={row.titleId}
                className={cn(
                  "group/card relative min-w-0 rounded-card",
                  index > mobileEnd && "max-md:hidden",
                  mobilePreview && "max-md:pointer-events-none",
                  desktopPreview && "md:pointer-events-none",
                )}
              >
                <div
                  className={cn(
                    // Esmaecido e desfocado; o "Ver mais" fica fora deste
                    // bloco e continua nítido.
                    mobilePreview && "max-md:opacity-40 max-md:blur-xs",
                    desktopPreview && "md:opacity-40 md:blur-xs",
                  )}
                >
                  <PosterRow
                    posterPath={row.posterPath}
                    posterAlt={row.posterAlt}
                    size="sm"
                    posterHref={row.href}
                    centered
                    trailing={
                      <div className="relative z-10">
                        <QuickMark
                          target={row.mark}
                          label={row.markLabel}
                          failed={labels.markFailed}
                          done={held.some(
                            (h) => h.row.titleId === row.titleId && h.done,
                          )}
                          onStart={() => start(row, index)}
                          onMarked={() => marked(row)}
                          onFailed={() => release(row.titleId)}
                        />
                      </div>
                    }
                  >
                    {/* O cartão inteiro (menos os controles com `z-10`) é o
                        alvo do toque, sem destaque no hover. No celular leva
                        à tela do episódio (ou à do título, no filme), que já
                        é uma tela cheia com o frame; no desktop abre a folha
                        do item (#653). O nome e o pôster levam à página do
                        título e são o único destaque no hover (um acende o
                        outro). Só CSS decide celular ou desktop. */}
                    <Link
                      href={row.episodeHref ?? row.href}
                      prefetch={false}
                      aria-label={[row.title, row.position]
                        .filter(Boolean)
                        .join(" ")}
                      className="absolute inset-0 rounded-card md:hidden"
                    />
                    <button
                      type="button"
                      aria-label={[row.title, row.position]
                        .filter(Boolean)
                        .join(" ")}
                      onClick={() => setSheetRow(row)}
                      className="absolute inset-0 cursor-pointer rounded-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-md:hidden"
                    />
                    <Link
                      href={row.href}
                      prefetch={false}
                      data-title-link
                      className="relative z-10 w-fit max-w-full truncate font-semibold group-has-[[data-title-link]:hover]/card:text-accent-text"
                    >
                      {row.title}
                    </Link>
                    {row.position ? (
                      <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                        <PositionTag>{row.position}</PositionTag>
                        {row.episodeName ? (
                          <span className="truncate">{row.episodeName}</span>
                        ) : null}
                      </div>
                    ) : null}
                  </PosterRow>
                </div>
                {mobilePreview ? (
                  <div className="pointer-events-auto absolute inset-0 z-20 flex items-center justify-center md:hidden">
                    <SeeMore label={labels.seeMore} onClick={showMore} />
                  </div>
                ) : null}
                {index === desktopEnd ? (
                  // Centrado na linha, entre as duas colunas (gap-3: 6px de
                  // cada lado do vão).
                  <div className="pointer-events-auto absolute top-1/2 -right-1.5 z-20 hidden translate-x-1/2 -translate-y-1/2 md:block">
                    <SeeMore label={labels.seeMore} onClick={showMore} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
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
