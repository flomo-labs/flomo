import type { StatsBucket, StatsRange } from "./values";

// Janela de um período: de `from` a `to` (inclusivos; nulos em "Tudo"), com o
// período anterior para comparação. O balde vem da janela, como no app Saúde:
// semana e mês em dias, ano em meses, tudo em anos.
export type StatsWindow = {
  range: StatsRange;
  bucket: StatsBucket;
  from: string | null;
  to: string | null;
  prevFrom: string | null;
  prevTo: string | null;
};

const DAY_MS = 86_400_000;
const TIME_ZONE = "America/Sao_Paulo";

function parse(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function format(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number) {
  return format(new Date(parse(date).getTime() + days * DAY_MS));
}

function addMonths(date: string, months: number) {
  const d = parse(date);
  return format(
    new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1)),
  );
}

function lastDayOfMonth(firstOfMonth: string) {
  return addDays(addMonths(firstOfMonth, 1), -1);
}

// Dia de hoje no fuso do produto.
export function todayInSaoPaulo(now: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

// `offset` 0 é o período atual, -1 o anterior (setas da tela); não passa de 0.
// A semana vai de domingo a sábado.
export function buildWindow(
  range: StatsRange,
  today: string,
  offset = 0,
): StatsWindow {
  // Entrada inválida (NaN, fração) volta ao período atual.
  const steps = Number.isInteger(offset)
    ? Math.max(Math.min(offset, 0), -1200)
    : 0;
  switch (range) {
    case "week": {
      const sunday = addDays(today, -parse(today).getUTCDay() + steps * 7);
      return {
        range,
        bucket: "day",
        from: sunday,
        to: addDays(sunday, 6),
        prevFrom: addDays(sunday, -7),
        prevTo: addDays(sunday, -1),
      };
    }
    case "month": {
      const first = addMonths(`${today.slice(0, 7)}-01`, steps);
      const prev = addMonths(first, -1);
      return {
        range,
        bucket: "day",
        from: first,
        to: lastDayOfMonth(first),
        prevFrom: prev,
        prevTo: lastDayOfMonth(prev),
      };
    }
    case "year": {
      const year = Number(today.slice(0, 4)) + steps;
      return {
        range,
        bucket: "month",
        from: `${year}-01-01`,
        to: `${year}-12-31`,
        prevFrom: `${year - 1}-01-01`,
        prevTo: `${year - 1}-12-31`,
      };
    }
    case "all":
      return {
        range,
        bucket: "year",
        from: null,
        to: null,
        prevFrom: null,
        prevTo: null,
      };
  }
}

// Dias da janela que já passaram (base da média por dia). Em "Tudo", conta do
// início do ano do primeiro balde (`firstBucket`) até hoje.
export function elapsedDays(
  window: StatsWindow,
  today: string,
  firstBucket: string | null,
) {
  const from = window.from ?? firstBucket;
  if (!from || from > today) return 0;
  const end = window.to && window.to < today ? window.to : today;
  return (
    Math.round((parse(end).getTime() - parse(from).getTime()) / DAY_MS) + 1
  );
}

// Início de cada balde da janela, em ordem. Em "Tudo" vai do primeiro ano com
// registro (ou do ano atual, sem registro) até o ano atual.
export function bucketStarts(
  window: StatsWindow,
  today: string,
  firstBucket: string | null,
) {
  const starts: string[] = [];
  if (window.bucket === "day" && window.from && window.to) {
    for (let d = window.from; d <= window.to; d = addDays(d, 1)) starts.push(d);
  } else if (window.bucket === "month" && window.from) {
    for (let i = 0; i < 12; i++) starts.push(addMonths(window.from, i));
  } else {
    const thisYear = Number(today.slice(0, 4));
    const firstYear = firstBucket ? Number(firstBucket.slice(0, 4)) : thisYear;
    for (let y = Math.min(firstYear, thisYear); y <= thisYear; y++) {
      starts.push(`${y}-01-01`);
    }
  }
  return starts;
}
