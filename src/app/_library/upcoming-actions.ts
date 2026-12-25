"use server";

import { getTranslations } from "next-intl/server";
import type { UpcomingCursor } from "@/contracts/library";
import { CATALOG_COUNTRY } from "@/domain/catalog/types";
import {
  listUpcoming,
  upcomingGroup,
  type UpcomingGroup,
} from "@/domain/library/upcoming";
import { todayIn } from "@/domain/library/watch-date";
import { withUser } from "@/infra/db/client";
import { createLibraryRepository } from "@/infra/db/library-repository";
import { getCurrentUser } from "../_auth/session";
import { featureEnabled } from "../_early-access/feature";

export type UpcomingRow = {
  titleId: string;
  title: string;
  posterPath: string | null;
  posterAlt: string;
  // "T2:E4" ou "Filme".
  tag: string;
  episodeName: string | null;
  dateLabel: string;
  group: UpcomingGroup;
};

export type UpcomingResult = {
  rows: UpcomingRow[];
  nextCursor: UpcomingCursor | null;
};

// A data do catálogo não tem hora: formatada em UTC para não mudar de dia.
function dateLabel(date: string, today: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: date.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  }).format(new Date(date));
}

// Uma página de "Em breve", pedida só quando a aba é aberta. `null` sem login,
// sem a chave `calendario` ou quando não dá para ler.
export async function loadUpcoming(
  after: unknown = null,
): Promise<UpcomingResult | null> {
  try {
    const user = await getCurrentUser();
    if (!user || !(await featureEnabled("calendario"))) return null;
    const now = new Date();
    const result = await withUser(user.claims, (tx) =>
      listUpcoming(
        { library: createLibraryRepository(tx), now: () => now },
        { id: user.id },
        { after },
      ),
    );
    if (!result.ok) return null;
    const t = await getTranslations("Following");
    const tt = await getTranslations("Title");
    const today = todayIn(CATALOG_COUNTRY, now);
    return {
      nextCursor: result.value.nextCursor,
      rows: result.value.items.map((item) => ({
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
        dateLabel: dateLabel(item.date, today),
        group: upcomingGroup(item.date, today),
      })),
    };
  } catch (error) {
    console.error("Falha ao ler os lançamentos:", error);
    return null;
  }
}
