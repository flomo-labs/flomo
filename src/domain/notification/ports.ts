import type {
  NotificationCursor,
  NotificationPreferences,
  NotificationType,
  OptionalNotificationType,
} from "@/contracts/notification";

// Quem agiu, quando o tipo tem ator e a pessoa pode vê-lo (sem bloqueio).
export type NotificationActor = {
  id: string;
  handle: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export type Notification = {
  id: string;
  type: NotificationType;
  // Nulo nos tipos de moderação. Num grupo, a pessoa mais recente que não
  // esteja bloqueada.
  actor: NotificationActor | null;
  // Quantas pessoas (sem as bloqueadas) o grupo reúne ("4 pessoas curtiram"); 1
  // fora de grupo.
  actorCount: number;
  targetType: string | null;
  targetId: string | null;
  createdAt: Date;
  readAt: Date | null;
};

export type CommentTarget = { titleId: string; episodeId: string | null };

export type NotificationPage = {
  items: Notification[];
  nextCursor: NotificationCursor | null;
};

// Porta das notificações, implementada em infra/. Dentro do `withUser`; só a
// dona lê e marca como lida. Quem cria é o banco (`app.notification_create`,
// chamada pelas funções que geram os eventos, #824).
export interface NotificationRepository {
  list(cursor?: NotificationCursor): Promise<NotificationPage>;
  // Já limitada a `UNREAD_COUNT_CAP`.
  unreadCount(): Promise<number>;
  // false se não existe, é de outra pessoa ou já estava lida.
  markRead(id: string): Promise<boolean>;
  // Quantas passaram de não lida a lida.
  markAllRead(): Promise<number>;
  // Valor que vale hoje para cada tipo opcional (sem escolha gravada = ligado).
  getPreferences(): Promise<NotificationPreferences>;
  // Liga ou desliga um tipo opcional (só no app). Desligar não apaga as já
  // criadas; só impede as próximas.
  // Título (e episódio) de cada comentário curtido, para o destino da
  // notificação (#826). Só os que a pessoa pode ler; os demais ficam de fora.
  commentTargets(ids: string[]): Promise<Map<string, CommentTarget>>;
  setPreference(
    type: OptionalNotificationType,
    enabled: boolean,
  ): Promise<void>;
}
