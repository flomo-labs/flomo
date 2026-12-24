import { UserAvatar } from "@/components/profile/user-avatar";
import type { QueuedReport } from "@/domain/moderation/ports";
import type { QueueLabels } from "./labels";

// Conteúdo do perfil denunciado, para decidir o que limpar (#818): foto maior,
// nome de exibição, nome de usuário e bio, também de perfil privado.
export function ReportedProfile({
  report,
  labels,
}: {
  report: Pick<QueuedReport, "targetProfile" | "targetBio">;
  labels: QueueLabels;
}) {
  const profile = report.targetProfile;
  if (!profile) return <p>{labels.noHandle}</p>;
  const rows = [
    [labels.fields.display_name, profile.displayName],
    [labels.fields.handle, profile.handle],
    [labels.fields.bio, report.targetBio],
  ] as const;
  return (
    <div className="flex items-start gap-3 rounded-field bg-field-fill p-3">
      <UserAvatar
        avatarUrl={profile.avatarUrl}
        displayName={profile.displayName}
        handle={profile.handle}
        className="size-24"
      />
      <dl className="flex min-w-0 flex-1 flex-col gap-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="break-words whitespace-pre-wrap">
              {value?.trim() ? value : labels.emptyField}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
