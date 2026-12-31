import { describe, expect, it } from "vitest";
import { classifyTitle, type CategorySignals } from "./categories";

function signals(over: Partial<CategorySignals> = {}): CategorySignals {
  return {
    mediaType: "tv",
    originCountries: ["US"],
    soapOpera: false,
    animation: false,
    tvShow: false,
    documentary: false,
    ...over,
  };
}

describe("categoria do título", () => {
  it.each([
    ["série comum", {}, "series"],
    ["filme comum", { mediaType: "movie" }, "movie"],
    [
      "novela brasileira",
      { soapOpera: true, originCountries: ["BR"] },
      "soap_opera",
    ],
    ["Soap de fora da lista", { soapOpera: true }, "series"],
    ["anime", { animation: true, originCountries: ["JP"] }, "anime"],
    [
      "filme anime",
      { mediaType: "movie", animation: true, originCountries: ["JP"] },
      "anime",
    ],
    ["animação ocidental", { animation: true }, "series"],
    ["programa", { tvShow: true }, "tv_show"],
    ["série documental", { documentary: true }, "documentary"],
    [
      "filme documentário",
      { mediaType: "movie", documentary: true },
      "documentary",
    ],
    [
      "programa com gênero documentário",
      { tvShow: true, documentary: true },
      "tv_show",
    ],
    [
      "filme com sinal de novela",
      { mediaType: "movie", soapOpera: true, originCountries: ["BR"] },
      "movie",
    ],
  ] as const)("%s", (_name, over, expected) => {
    expect(classifyTitle(signals(over as Partial<CategorySignals>))).toBe(
      expected,
    );
  });
});
