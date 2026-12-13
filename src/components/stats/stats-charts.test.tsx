// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BarChart } from "./bar-chart";
import { HorizontalBarChart } from "./horizontal-bar-chart";
import { MetricCard } from "./metric-card";
import { Sparkline } from "./sparkline";
import { StackedBar } from "./stacked-bar";

afterEach(cleanup);

describe("gráficos das Estatísticas (#563)", () => {
  it("MetricCard lê a variação por extenso e mostra o gráfico", () => {
    render(
      <MetricCard
        label="Tempo assistido"
        value="6"
        unit="h"
        delta={{
          text: "12%",
          direction: "down",
          srText: "12% a menos que o mês anterior",
        }}
      >
        <p>gráfico</p>
      </MetricCard>,
    );
    expect(screen.getByText("12% a menos que o mês anterior")).toBeTruthy();
    expect(screen.getByText("gráfico")).toBeTruthy();
  });

  it("Sparkline traz a tabela equivalente, mesmo sem dados", () => {
    render(
      <Sparkline
        ariaLabel="Episódios por dia"
        labelHeader="Dia"
        valueHeader="Episódios"
        points={[
          { label: "1", value: 0 },
          { label: "2", value: 3 },
        ]}
      />,
    );
    expect(
      screen.getByRole("table", { name: "Episódios por dia" }),
    ).toBeTruthy();
    expect(screen.getAllByRole("row")).toHaveLength(3);
    cleanup();
    render(
      <Sparkline
        ariaLabel="vazio"
        labelHeader="a"
        valueHeader="b"
        points={[]}
      />,
    );
    expect(screen.getByRole("table", { name: "vazio" })).toBeTruthy();
  });

  it("StackedBar mostra nome e número de cada parte na legenda e na tabela", () => {
    render(
      <StackedBar
        ariaLabel="Biblioteca por situação"
        labelHeader="Situação"
        valueHeader="Títulos"
        segments={[
          { key: "a", label: "Assistindo", value: 4, tone: "primary" },
          { key: "b", label: "Concluído", value: 0, tone: "success" },
        ]}
      />,
    );
    expect(screen.getByRole("cell", { name: "4" })).toBeTruthy();
    expect(screen.getByRole("rowheader", { name: "Concluído" })).toBeTruthy();
  });

  it("BarChart: barras viram botões com onSelect e marcam a escolhida", async () => {
    const onSelect = vi.fn();
    render(
      <BarChart
        ariaLabel="Episódios por mês"
        labelHeader="Mês"
        series={[
          { key: "app", label: "No Flomo", tone: "primary" },
          { key: "imp", label: "Importados", tone: "imported" },
        ]}
        bars={[
          { id: "1", label: "janeiro", values: { app: 2, imp: 1 } },
          { id: "2", label: "fevereiro", values: { app: 0, imp: 0 } },
        ]}
        selectedId="1"
        onSelect={onSelect}
        selectLabel={(b) => `Ver ${b.label}`}
      />,
    );
    const first = screen.getByRole("button", { name: "Ver janeiro" });
    expect(first.getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(
      screen.getByRole("button", { name: "Ver fevereiro" }),
    );
    expect(onSelect).toHaveBeenCalledWith("2");
    expect(
      screen.getByRole("columnheader", { name: "Importados" }),
    ).toBeTruthy();
  });

  it("BarChart sem onSelect não tem botões", () => {
    render(
      <BarChart
        ariaLabel="x"
        labelHeader="d"
        series={[{ key: "a", label: "A", tone: "primary" }]}
        bars={[{ id: "1", label: "um", values: { a: 1 } }]}
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("BarChart compacto (#564)", () => {
  it("usa a altura baixa nos cartões do resumo", () => {
    const { container } = render(
      <BarChart
        compact
        bars={[{ id: "a", label: "A", values: { v: 1 } }]}
        series={[{ key: "v", label: "Total", tone: "primary" }]}
        ariaLabel="Teste"
        labelHeader="Período"
      />,
    );
    expect(container.querySelector("ul.h-16")).not.toBeNull();
  });
});

describe("MetricCard com detalhe (#860)", () => {
  it("o rótulo vira link com nome acessível próprio", () => {
    render(
      <MetricCard
        label="Episódios"
        value="4"
        href="/estatisticas/episodios?periodo=month"
        linkLabel="Ver detalhes de Episódios"
      />,
    );
    const link = screen.getByRole("link", {
      name: "Ver detalhes de Episódios",
    });
    expect(link.getAttribute("href")).toBe(
      "/estatisticas/episodios?periodo=month",
    );
  });
});

describe("HorizontalBarChart (#860)", () => {
  it("lista o período mais recente primeiro e traz a tabela equivalente", () => {
    render(
      <HorizontalBarChart
        ariaLabel="Episódios por ano"
        labelHeader="Período"
        series={[{ key: "app", label: "No Flomo", tone: "primary" }]}
        bars={[
          { id: "2025", label: "2025", values: { app: 2 } },
          { id: "2026", label: "2026", values: { app: 5 } },
        ]}
      />,
    );
    // Tabela para leitor de tela: cabeçalho e uma linha por ano.
    expect(screen.getAllByRole("row")).toHaveLength(3);
    const years = document.querySelectorAll("ul > li > span:first-child");
    expect(years[0].textContent).toBe("2026");
    expect(years[1].textContent).toBe("2025");
  });
});
