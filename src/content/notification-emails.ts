// Texto dos e-mails das notificações essenciais (#828). Neutro e sem detalhe:
// quem pediu para seguir, o conteúdo moderado e a decisão só aparecem no app,
// depois de entrar na conta.
import type { NotificationEmailType } from "@/domain/email/ports";

export type NotificationEmailText = {
  subject: string;
  preheader: string;
  title: string;
  paragraphs: readonly string[];
  buttonLabel: string;
  // Destino do botão, no site.
  href: string;
};

const moderation = {
  buttonLabel: "Ver no Flomo",
  href: "/avisos-da-moderacao",
};

export const notificationEmails: Record<
  NotificationEmailType,
  NotificationEmailText
> = {
  follow_request: {
    subject: "Novo pedido para seguir você no Flomo",
    preheader: "Há um pedido esperando a sua resposta.",
    title: "Pedido para seguir",
    paragraphs: [
      "Alguém pediu para seguir o seu perfil. Entre na sua conta para aceitar ou recusar.",
    ],
    buttonLabel: "Ver pedido",
    href: "/notificacoes",
  },
  moderation_notice: {
    ...moderation,
    subject: "Aviso da moderação do Flomo",
    preheader: "Há um aviso sobre um conteúdo seu.",
    title: "Aviso da moderação",
    paragraphs: [
      "A moderação tomou uma decisão sobre um conteúdo seu. Entre na sua conta para ler o aviso e, se quiser, contestar.",
    ],
  },
  moderation_sanction: {
    ...moderation,
    subject: "Aviso sobre a sua conta no Flomo",
    preheader: "Há uma decisão da moderação sobre a sua conta.",
    title: "Decisão sobre a sua conta",
    paragraphs: [
      "A moderação aplicou uma medida à sua conta. Entre na sua conta para ler o motivo e, se quiser, contestar.",
    ],
  },
  contest_outcome: {
    ...moderation,
    subject: "Resultado da sua contestação no Flomo",
    preheader: "A sua contestação foi analisada.",
    title: "Contestação analisada",
    paragraphs: [
      "A contestação que você enviou foi analisada. Entre na sua conta para ver o resultado.",
    ],
  },
};
