import { todayInSaoPaulo } from "../stats/window";
import { RECAP_BLOCKS, recapContext, type RecapBlocks } from "./blocks";
import type { YearRecapRepository } from "./ports";

export type YearRecap = { year: number } & RecapBlocks;

// Resumo do ano do próprio usuário (#459). Ano ausente ou inválido vira o ano
// atual. Bloco sem dado vem `null`.
export async function getYearRecap(
  repo: YearRecapRepository,
  input: { year?: number; now?: Date } = {},
): Promise<YearRecap> {
  const thisYear = Number(todayInSaoPaulo(input.now ?? new Date()).slice(0, 4));
  const year =
    input.year !== undefined &&
    Number.isInteger(input.year) &&
    input.year >= 1900 &&
    input.year <= thisYear
      ? input.year
      : thisYear;
  const context = recapContext(await repo.load(year));
  const blocks = Object.fromEntries(
    Object.entries(RECAP_BLOCKS).map(([key, build]) => [key, build(context)]),
  ) as RecapBlocks;
  return { year, ...blocks };
}
