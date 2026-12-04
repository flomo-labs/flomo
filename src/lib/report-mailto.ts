// Monta o link `mailto:` da denúncia (#483): o e-mail já sai com assunto e
// corpo preenchidos, para a pessoa só escrever o motivo e enviar.
export function buildReportMailto(
  email: string,
  subject: string,
  body: string,
): string {
  const params = [
    `subject=${encodeURIComponent(subject)}`,
    `body=${encodeURIComponent(body)}`,
  ].join("&");
  return `mailto:${email}?${params}`;
}

// Troca cada `{chave}` do texto pelo valor correspondente; chave sem valor
// fica como está.
export function fillReportTemplate(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? values[key] : match,
  );
}
