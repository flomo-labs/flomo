// E-mails do app (#783, épica #910). O domínio não conhece o provedor de envio
// nem o banco: fala com as portas abaixo, implementadas em `infra/`.

export type OutgoingEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  // Cabeçalhos extras (ex.: List-Unsubscribe).
  headers?: Record<string, string>;
  // Mesma chave, mesmo e-mail: o provedor não envia duas vezes se a chamada
  // for repetida (rede, nova tentativa).
  idempotencyKey?: string;
};

export type EmailSender = {
  // Lança se o provedor recusar ou estiver fora do ar.
  send(email: OutgoingEmail): Promise<void>;
};

export type NoticeRecipient = { userId: string; email: string };

export type NoticeAudience = {
  noticeId: string;
  // Só recebe quem criou a conta antes deste instante.
  registeredBefore: Date;
  // Restringe a uma pessoa (teste do primeiro envio).
  onlyUserId?: string;
};

// E-mail das notificações essenciais (#828): só estes tipos têm e-mail.
export type NotificationEmailType =
  | "follow_request"
  | "moderation_notice"
  | "moderation_sanction"
  | "contest_outcome";

export type NotificationEmailRecipient = {
  userId: string;
  email: string;
  type: NotificationEmailType;
  // Id da notificação (moderação) ou de quem pediu para seguir.
  sourceId: string;
};

// A reserva grava o registro antes do envio e aplica no banco quem pode
// receber, o limite por pessoa e o teto do dia.
export type NotificationEmailRepository = {
  claim(limit: number): Promise<NotificationEmailRecipient[]>;
  release(recipient: NotificationEmailRecipient): Promise<void>;
  // Desliga o e-mail de pedido de seguir. Falso se a conta não existe mais.
  optOutOfFollowRequests(userId: string): Promise<boolean>;
};

// Porta do aviso único por e-mail. A reserva grava o registro antes do envio:
// quem foi reservado nunca é reservado de novo, mesmo com execuções ao mesmo
// tempo.
export type NoticeEmailRepository = {
  countPending(audience: NoticeAudience): Promise<number>;
  claim(audience: NoticeAudience, limit: number): Promise<NoticeRecipient[]>;
  // Desfaz a reserva de quem não recebeu, para uma próxima execução tentar.
  release(noticeId: string, userId: string): Promise<void>;
  // Devolve falso se a conta não existe mais.
  optOutOfAnnouncements(userId: string): Promise<boolean>;
};

// Preferências de e-mail da pessoa logada (#829).
export type EmailPreferenceRepository = {
  getAnnouncements(): Promise<boolean>;
  // Nulo quando a pessoa nunca escolheu.
  getFollowRequest(): Promise<boolean | null>;
  setAnnouncements(enabled: boolean): Promise<void>;
  setFollowRequest(enabled: boolean): Promise<void>;
};
