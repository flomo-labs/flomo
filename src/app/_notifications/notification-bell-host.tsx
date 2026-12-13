import { NotificationBell } from "@/components/notifications/notification-bell";
import { getCurrentUser } from "../_auth/session";
import { loadNotificationsLabels } from "./labels";
import { loadUnreadCountCached } from "./queries";

// Sino do cabeçalho (#826), só para quem entrou. A contagem vem do cache de
// servidor de cerca de 60 s; se a leitura falhar, o sino fica sem selo.
export async function NotificationBellHost() {
  const user = await getCurrentUser();
  if (!user) return null;
  const [count, labels] = await Promise.all([
    loadUnreadCountCached(user.claims).catch(() => null),
    loadNotificationsLabels(),
  ]);
  return <NotificationBell initialCount={count} labels={labels} />;
}
