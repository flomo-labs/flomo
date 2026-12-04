import { describe, expect, it } from "vitest";
import { parseDiscoverHint } from "./discover-hint";

const now = new Date("2026-12-04T12:00:00Z");
const parse = (q: string) => parseDiscoverHint(q, now);

describe("parseDiscoverHint", () => {
  it("gênero e ano viram filtros", () => {
    const hint = parse("terror 2020");
    expect(hint).toMatchObject({ genres: ["terror"], year: 2020 });
    expect(hint?.href).toBe("/descobrir?genero=terror&ano=2020");
  });

  it("ignora acento, caixa e plural", () => {
    expect(parse("Comédias")?.genres).toEqual(["comedia"]);
    expect(parse("AÇÃO")?.genres).toEqual(["acao"]);
  });

  it("entende o tipo e os conectivos", () => {
    const hint = parse("filmes de terror dos anos 2010");
    expect(hint).toMatchObject({
      media: "filmes",
      genres: ["terror"],
      yearBand: "2010s",
    });
    expect(hint?.href).toBe(
      "/descobrir?tipo=filmes&genero=terror&decada=2010s",
    );
    expect(parse("novelas romance")?.href).toBe(
      "/descobrir?tipo=novelas&genero=romance",
    );
    expect(parse("animes")).toBeNull();
  });

  it("gênero de duas palavras e apelidos", () => {
    expect(parse("ficção científica")?.genres).toEqual(["ficcao-cientifica"]);
    expect(parse("sci-fi 2019")?.genres).toEqual(["ficcao-cientifica"]);
  });

  it("até 2 gêneros; mais que isso não é aviso", () => {
    expect(parse("drama crime")?.genres).toEqual(["drama", "crime"]);
    expect(parse("drama crime terror")).toBeNull();
  });

  it("palavra desconhecida indica título", () => {
    expect(parse("breaking bad 2008")).toBeNull();
    expect(parse("drama coreano")).toBeNull();
    expect(parse("terror na casa")).toBeNull();
  });

  it("ano sozinho ou tipo sozinho não é aviso", () => {
    expect(parse("2012")).toBeNull();
    expect(parse("filmes")).toBeNull();
    expect(parse("filmes 2012")?.href).toBe("/descobrir?tipo=filmes&ano=2012");
  });

  it("ano fora do intervalo ou repetido não vale", () => {
    expect(parse("terror 1800")).toBeNull();
    expect(parse("terror 2030")).toBeNull();
    expect(parse("terror 2020 2021")).toBeNull();
    expect(parse("terror 2020s 2021")).toBeNull();
  });

  it("usa o tipo da busca quando o texto não traz um", () => {
    const now2 = now;
    expect(parseDiscoverHint("terror 2020", now2, "filmes")?.href).toBe(
      "/descobrir?tipo=filmes&genero=terror&ano=2020",
    );
    expect(parseDiscoverHint("series terror", now2, "filmes")?.media).toBe(
      "series",
    );
  });

  it("texto vazio ou muito longo", () => {
    expect(parse("  ")).toBeNull();
    expect(parse("terror ".repeat(9))).toBeNull();
  });
});
