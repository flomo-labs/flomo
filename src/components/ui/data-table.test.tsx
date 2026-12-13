import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  DataTable,
  nextSort,
  sortRows,
  type DataTableColumn,
} from "./data-table";

type Row = { id: string; name: string; age: number | null };
const rows: Row[] = [
  { id: "1", name: "Bia", age: 30 },
  { id: "2", name: "ana", age: null },
  { id: "3", name: "Caio", age: 5 },
];
const columns: DataTableColumn<Row>[] = [
  { id: "name", header: "Nome", cell: (r) => r.name, sortValue: (r) => r.name },
  { id: "age", header: "Idade", cell: (r) => r.age, sortValue: (r) => r.age },
  { id: "plain", header: "Outro", cell: () => "x" },
];

describe("sortRows (#849)", () => {
  const names = (s: Parameters<typeof sortRows>[2]) =>
    sortRows(rows, columns, s).map((r) => r.name);

  it("sem ordenação mantém a ordem original", () => {
    expect(names(null)).toEqual(["Bia", "ana", "Caio"]);
  });
  it("texto ignora maiúsculas, nos dois sentidos", () => {
    expect(names({ id: "name", direction: "asc" })).toEqual([
      "ana",
      "Bia",
      "Caio",
    ]);
    expect(names({ id: "name", direction: "desc" })).toEqual([
      "Caio",
      "Bia",
      "ana",
    ]);
  });
  it("números comparam como número e vazio vai para o fim", () => {
    expect(names({ id: "age", direction: "asc" })).toEqual([
      "Caio",
      "Bia",
      "ana",
    ]);
    expect(names({ id: "age", direction: "desc" })).toEqual([
      "Bia",
      "Caio",
      "ana",
    ]);
  });
  it("coluna sem sortValue não ordena", () => {
    expect(names({ id: "plain", direction: "asc" })).toEqual([
      "Bia",
      "ana",
      "Caio",
    ]);
  });
});

describe("nextSort", () => {
  it("alterna crescente, decrescente e original", () => {
    const a = nextSort(null, "name");
    expect(a).toEqual({ id: "name", direction: "asc" });
    const b = nextSort(a, "name");
    expect(b).toEqual({ id: "name", direction: "desc" });
    expect(nextSort(b, "name")).toBeNull();
    expect(nextSort(b, "age")).toEqual({ id: "age", direction: "asc" });
  });
});

describe("DataTable", () => {
  const render = (props: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) =>
    renderToStaticMarkup(
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        caption="Pessoas"
        {...props}
      />,
    );

  it("usa table semântico com cabeçalho, botão de ordenação e aria-sort", () => {
    const html = render();
    expect(html).toContain("<table");
    expect(html).toContain('<caption class="sr-only">Pessoas</caption>');
    expect(html).toContain('scope="col"');
    expect(html).toContain('aria-sort="none"');
    expect(html.match(/<button/g)).toHaveLength(2); // só colunas ordenáveis
  });
  it("tem a versão empilhada para o celular com alvo de 44px nas ações", () => {
    const html = render({
      actions: () => <button type="button">Editar</button>,
    });
    expect(html).toContain("md:hidden");
    expect(html).toContain("min-h-touch");
    expect(html).toContain("<dl");
  });
  it("linha clicável ganha botão no título", () => {
    expect(
      render({ onRowClick: () => {}, rowLabel: (r) => `Abrir ${r.name}` }),
    ).toContain('aria-label="Abrir Bia"');
  });
  it("mostra o estado vazio", () => {
    const html = render({ rows: [], empty: "Sem pessoas." });
    expect(html).toContain("Sem pessoas.");
    expect(html).not.toContain("<table");
  });
});
