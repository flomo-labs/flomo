// Categoria de um título (#92). O adaptador do provedor traduz os dados dele
// para estes sinais, e a regra fica aqui. A correção de quem administra
// (`title_category_corrections`) vale acima do resultado.

export type TitleCategory =
  "movie" | "series" | "soap_opera" | "anime" | "tv_show" | "documentary";

export type CategorySignals = {
  mediaType: "movie" | "tv";
  originCountries: string[];
  // Gênero Soap ou palavra-chave "telenovela".
  soapOpera: boolean;
  animation: boolean;
  // Formato de programa: reality, talk show ou jornalístico.
  tvShow: boolean;
  // Formato ou gênero documentário.
  documentary: boolean;
};

// Novela só destes países: fora deles o gênero Soap traz seriados.
export const SOAP_OPERA_COUNTRIES = [
  "BR",
  "MX",
  "AR",
  "CO",
  "CL",
  "PE",
  "VE",
  "PT",
  "ES",
];

export const ANIME_COUNTRY = "JP";

// A ordem das perguntas é a precedência entre categorias. Filme só pode ser
// anime, documentário ou filme.
export function classifyTitle(signals: CategorySignals): TitleCategory {
  const series = signals.mediaType === "tv";
  if (
    series &&
    signals.soapOpera &&
    signals.originCountries.some((c) => SOAP_OPERA_COUNTRIES.includes(c))
  ) {
    return "soap_opera";
  }
  if (signals.animation && signals.originCountries.includes(ANIME_COUNTRY)) {
    return "anime";
  }
  if (series && signals.tvShow) return "tv_show";
  if (signals.documentary) return "documentary";
  return series ? "series" : "movie";
}
