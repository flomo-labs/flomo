import Link from "next/link";
import type { MyRestriction } from "@/domain/moderation/ports";
import { fill, formatDate, type SanctionLabels } from "./labels";

// Aviso de quem está suspenso ou banido (#801), no topo dos avisos da
// moderação. Sem restrição ativa, não mostra nada. O banido é levado para esta
// tela e daqui às Configurações, para pedir exportação e exclusão da conta.
export function RestrictionBanner({
  restriction,
  labels,
}: {
  restriction: MyRestriction;
  labels: SanctionLabels["restriction"];
}) {
  if (!restriction) return null;
  const banned = restriction.kind === "banned";
  return (
    <div
      role="status"
      className="flex flex-col gap-2 rounded-field bg-field-fill p-4 text-sm"
    >
      <p className="font-medium">
        {banned ? labels.bannedTitle : labels.suspendedTitle}
      </p>
      <p className="text-muted-foreground">
        {banned
          ? labels.bannedBody
          : fill(labels.suspendedBody, {
              date: restriction.endsAt ? formatDate(restriction.endsAt) : "",
            })}
      </p>
      {banned ? (
        <Link
          href="/configuracoes/conta"
          className="w-fit underline underline-offset-4"
        >
          {labels.settingsLink}
        </Link>
      ) : null}
    </div>
  );
}
