// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { UpcomingCalendar } from "./upcoming-calendar";

vi.mock("./upcoming-actions", () => ({
  loadUpcomingMonth: vi.fn(async () => []),
}));

afterEach(cleanup);

const labels = {
  today: "Hoje",
  previousWeek: "Semana anterior",
  nextWeek: "Próxima semana",
  oneRelease: "1 lançamento",
  manyReleases: "{count} lançamentos",
  emptyDay: "Nada previsto.",
  failed: "Falhou.",
  retry: "Tentar de novo",
};

// Os dias de fora do mês ficam invisíveis, mas têm de guardar a largura: sem
// ela, o dia 1 vai para a coluna de domingo.
it("as casas antes do dia 1 mantêm a largura de um dia", () => {
  // Janeiro de 2027 começa numa sexta: cinco casas vazias antes.
  const { container } = render(
    <UpcomingCalendar today="2027-01-01" labels={labels} />,
  );
  const first = [...container.querySelectorAll("tbody tr:first-child td")];
  expect(first).toHaveLength(7);
  expect(first.slice(0, 5).map((cell) => cell.textContent)).toEqual(
    Array(5).fill(""),
  );
  for (const cell of first) expect(cell.className).toContain("size-control");
});
