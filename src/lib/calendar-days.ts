// Contas com dias de calendário (AAAA-MM-DD). Tudo em UTC, para o fuso de quem
// vê não mudar o dia.

const DAY_MS = 86_400_000;

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);
}

// A semana do dia, de domingo a sábado.
export function weekOf(day: string): string[] {
  const sunday = addDays(day, -new Date(day).getUTCDay());
  return Array.from({ length: 7 }, (_, index) => addDays(sunday, index));
}

// Primeiro e último dia do mês (AAAA-MM).
export function monthBounds(month: string): { from: string; to: string } {
  const [year, number] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${last}` };
}
