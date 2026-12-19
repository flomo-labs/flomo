import { CatalogUnavailableError, type CatalogDeps } from "./ports";
import { refreshTitle } from "./titles";

// Atualização diária das datas de lançamento (#740). Séries e filmes só se
// atualizavam quando alguém abria o título; aqui um lote limitado dos títulos
// que estão em alguma biblioteca e ainda podem mudar é atualizado por
// execução, pelo mesmo caminho da página do título (`refreshTitle`: grava o
// que veio, ou adia a próxima tentativa se o provedor não conhece mais o
// título). O que já foi atualizado sai da fila porque o prazo do cache anda,
// então repetir a execução não refaz o trabalho.

// Teto de títulos por execução e pausa entre chamadas ao provedor: respeitam o
// limite do TMDB e o tempo de CPU da Vercel. O que sobrar fica para a próxima.
export const REFRESH_BATCH_LIMIT = 40;
export const REFRESH_PAUSE_MS = 300;

export type RefreshDueTitlesOptions = {
  limit?: number;
  pauseMs?: number;
  sleep?: (ms: number) => Promise<void>;
};

export type RefreshDueTitlesResult = {
  // Quantos títulos estavam na fila desta execução.
  selected: number;
  refreshed: number;
  // O provedor não conhece mais o título (a próxima tentativa foi adiada).
  missing: number;
  failed: number;
  // O provedor ficou indisponível: a execução parou sem tentar o resto.
  stoppedEarly: boolean;
};

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function refreshDueTitles(
  deps: CatalogDeps,
  options: RefreshDueTitlesOptions = {},
): Promise<RefreshDueTitlesResult> {
  const limit = Math.max(0, options.limit ?? REFRESH_BATCH_LIMIT);
  const pauseMs = options.pauseMs ?? REFRESH_PAUSE_MS;
  const sleep = options.sleep ?? defaultSleep;

  const refs = await deps.store.listTitlesDueForRefresh(deps.now(), limit);
  const result: RefreshDueTitlesResult = {
    selected: refs.length,
    refreshed: 0,
    missing: 0,
    failed: 0,
    stoppedEarly: false,
  };

  for (const [index, ref] of refs.entries()) {
    if (index > 0 && pauseMs > 0) await sleep(pauseMs);
    try {
      const id = await refreshTitle(deps, ref);
      if (id) result.refreshed += 1;
      else result.missing += 1;
    } catch (error) {
      result.failed += 1;
      // Provedor fora do ar ou limitando: insistir só gasta o orçamento.
      if (error instanceof CatalogUnavailableError) {
        result.stoppedEarly = true;
        break;
      }
      console.error("Falha ao atualizar o título da fila diária:", error);
    }
  }
  return result;
}
