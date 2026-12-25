import type { CurrentUser } from "@/app/_auth/session";
import { getStatsDetail, type StatsDetail } from "@/domain/stats/get-detail";
import { getStatsOverview } from "@/domain/stats/get-stats";
import type { StatsOverview } from "@/domain/stats/get-stats";
import { getYearRecap, type YearRecap } from "@/domain/stats/year-recap";
import type { StatsRange } from "@/domain/stats/values";
import { STATS_RANGES } from "@/domain/stats/values";
import { withUser } from "@/infra/db/client";
import { createStatsRepository } from "@/infra/db/stats-repository";

// Cookie do interruptor "Incluir importados": a escolha fica só no aparelho.
// Sem cookie vale o padrão, ligado.
export const IMPORTED_COOKIE = "flomo-stats-importados";

export const DEFAULT_RANGE: StatsRange = "month";

export function parseRange(value: string | string[] | undefined): StatsRange {
  const v = Array.isArray(value) ? value[0] : value;
  return STATS_RANGES.find((r) => r === v) ?? DEFAULT_RANGE;
}

// Quantos períodos para trás (0 = atual). Entrada inválida volta ao atual.
export const MAX_OFFSET = 1200;
export function parseOffset(value: string | string[] | undefined): number {
  const v = Array.isArray(value) ? value[0] : value;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? Math.min(n, MAX_OFFSET) : 0;
}

// Resumo do próprio usuário (RLS pelo `withUser`); `null` quando a leitura
// falha, para a tela dizer isso em vez de quebrar.
export async function loadStatsOverview(
  user: CurrentUser,
  range: StatsRange,
  back = 0,
): Promise<StatsOverview | null> {
  try {
    return await withUser(user.claims, (tx) =>
      getStatsOverview(createStatsRepository(tx), { range, offset: -back }),
    );
  } catch (error) {
    console.error("Falha ao carregar as estatísticas:", error);
    return null;
  }
}

// Resumo e detalhe da mesma janela numa só transação; `null` quando a leitura
// falha, como no resumo.
export async function loadStatsDetail(
  user: CurrentUser,
  range: StatsRange,
  back = 0,
): Promise<{ overview: StatsOverview; detail: StatsDetail } | null> {
  try {
    return await withUser(user.claims, async (tx) => {
      const repo = createStatsRepository(tx);
      const overview = await getStatsOverview(repo, { range, offset: -back });
      const detail = await getStatsDetail(repo, { range, offset: -back });
      return { overview, detail };
    });
  } catch (error) {
    console.error("Falha ao carregar o detalhe das estatísticas:", error);
    return null;
  }
}

// Resumo do ano do próprio usuário (#459); `null` quando a leitura falha.
export async function loadYearRecap(
  user: CurrentUser,
  year?: number,
): Promise<YearRecap | null> {
  try {
    return await withUser(user.claims, (tx) =>
      getYearRecap(createStatsRepository(tx), { year }),
    );
  } catch (error) {
    console.error("Falha ao carregar o resumo do ano:", error);
    return null;
  }
}
