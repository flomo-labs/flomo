"use server";

import { getTranslations } from "next-intl/server";
import type { UpcomingCursor } from "@/contracts/library";
import { CATALOG_COUNTRY } from "@/domain/catalog/types";
import {
  listUpcoming,
  listUpcomingRange,
  upcomingGroup,
  type UpcomingGroup,
} from "@/domain/library/upcoming";
import type { UpcomingItem } from "@/domain/library/ports";
import { todayIn } from "@/domain/library/watch-date";
import { withUser } from "@/infra/db/client";
import { createLibraryRepository } from "@/infra/db/library-repository";
import { monthBounds } from "@/lib/calendar-days";
import { getCurrentUser } from "../_auth/session";

export type UpcomingEntry = {
  titleId: string;
  title: string;
  posterPath: string | null;
  posterAlt: string;
  // "T2:E4" ou "Filme".
  tag: string;
  episodeName: string | null;
};

export type UpcomingRow = UpcomingEntry & {
  dateLabel: string;
  group: UpcomingGroup;
};

// Um lançamento no calendário: o dia (AAAA-MM-DD) e, em série, o episódio, que
// distingue as linhas quando saem vários no mesmo dia.
export type UpcomingDayEntry = UpcomingEntry & {
  date: string;
  episodeId: string | null;
};

export type UpcomingResult = {
  rows: UpcomingRow[];
  nextCursor: UpcomingCursor | null;
};

// A data do catálogo não tem hora: formatada em UTC para não mudar de dia.
function dateLabel(date: string, today: string): string {
  // Curta, para caber na linha: "sex, 1 jan" e, em outro ano, "5 fev 2028".
  const thisYear = date.slice(0, 4) === today.slice(0, 4);
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    weekday: thisYear ? "short" : undefined,
    day: "numeric",
    month: "short",
    year: thisYear ? undefined : "numeric",
  })
    .format(new Date(date))
    .replaceAll(".", "")
    .replaceAll(" de ", " ");
}

// Os textos de um lançamento, já traduzidos.
async function entryMapper() {
  const t = await getTranslations("Following");
  const tt = await getTranslations("Title");
  return (item: UpcomingItem): UpcomingEntry => ({
    titleId: item.titleId,
    title: item.title,
    posterPath: item.posterPath,
    posterAlt: tt("poster", { title: item.title }),
    tag: item.next
      ? t("position", {
          season: item.next.seasonNumber,
          episode: item.next.episodeNumber,
        })
      : t("upcoming.movie"),
    episodeName: item.next?.episodeName || null,
  });
}

// Uma página de "Em breve", pedida só quando a aba é aberta. `null` sem login
// ou quando não dá para ler.
export async function loadUpcoming(
  after: unknown = null,
): Promise<UpcomingResult | null> {
  try {
    const user = await getCurrentUser();
    if (!user) return null;
    const now = new Date();
    const result = await withUser(user.claims, (tx) =>
      listUpcoming(
        { library: createLibraryRepository(tx), now: () => now },
        { id: user.id },
        { after },
      ),
    );
    if (!result.ok) return null;
    const entry = await entryMapper();
    const today = todayIn(CATALOG_COUNTRY, now);
    return {
      nextCursor: result.value.nextCursor,
      rows: result.value.items.map((item) => ({
        ...entry(item),
        dateLabel: dateLabel(item.date, today),
        group: upcomingGroup(item.date, today),
      })),
    };
  } catch (error) {
    console.error("Falha ao ler os lançamentos:", error);
    return null;
  }
}

// Os lançamentos de um mês (AAAA-MM) para o calendário, pedidos só quando ele é
// aberto ou muda de mês. `null` sem login ou quando não dá para ler.
export async function loadUpcomingMonth(
  month: unknown,
): Promise<UpcomingDayEntry[] | null> {
  if (typeof month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return null;
  }
  try {
    const user = await getCurrentUser();
    if (!user) return null;
    const result = await withUser(user.claims, (tx) =>
      listUpcomingRange(
        { library: createLibraryRepository(tx), now: () => new Date() },
        { id: user.id },
        monthBounds(month),
      ),
    );
    if (!result.ok) return null;
    const entry = await entryMapper();
    return result.value.map((item) => ({
      ...entry(item),
      date: item.date,
      episodeId: item.next?.episodeId ?? null,
    }));
  } catch (error) {
    console.error("Falha ao ler os lançamentos do mês:", error);
    return null;
  }
}
