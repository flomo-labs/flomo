// O que a medição de visitas pode receber de um endereço (#456): a tela, sem o
// que identifica quem usa. A consulta leva o texto buscado e tokens de link, e o
// caminho do perfil leva o nome de usuário.

const PROFILE = /^\/(@|perfil\/)[^/]+/;

export function redactPath(path: string): string {
  return path.replace(PROFILE, "/$1[perfil]");
}

// Só os parâmetros de campanha passam: a lista é fechada para um parâmetro novo
// não vazar por esquecimento.
const CAMPAIGN_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
];

export function redactUrl(url: string): string {
  const source = new URL(url);
  const safe = new URL(redactPath(source.pathname), source.origin);
  for (const name of CAMPAIGN_PARAMS) {
    const value = source.searchParams.get(name);
    if (value !== null) safe.searchParams.set(name, value);
  }
  return safe.toString();
}
