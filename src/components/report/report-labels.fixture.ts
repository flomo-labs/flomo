import type { ReportLabels } from "./report-dialog";

// Textos de teste do diálogo de denúncia.
export const reportLabelsFixture: ReportLabels = {
  label: "Denunciar",
  aria: "Denunciar comentário de {name}",
  title: "Denunciar",
  subject: "Comentário de {name}.",
  description: "Escolha o motivo.",
  reasons: {
    spam: "Spam",
    harassment: "Assédio",
    hate: "Ódio",
    sexual: "Sexual",
    violence: "Violência",
    other: "Outro",
  },
  reasonsLabel: "Motivo da denúncia",
  detailsLabel: "Conte o que aconteceu",
  detailsHint: "Até 500 caracteres.",
  submit: "Enviar denúncia",
  cancel: "Cancelar",
  sent: "Denúncia enviada.",
  rateLimited: "Muitas denúncias.",
  failed: "Falhou.",
  loginRequired: "Entre para denunciar.",
};
