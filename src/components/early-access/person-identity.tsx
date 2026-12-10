import type { ProfileSummary } from "@/domain/early-access/ports";
import { UserAvatar } from "@/components/profile/user-avatar";

// Quem é a pessoa, como quem administra precisa ver: foto, nome exibido e nome
// de usuário (de qualquer perfil, também privado). Sem perfil, só o rótulo.
export function PersonIdentity({
  profile,
  fallbackName,
  children,
}: {
  profile: ProfileSummary | null;
  fallbackName: string;
  children?: React.ReactNode;
}) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <UserAvatar
        avatarUrl={profile?.avatarUrl}
        displayName={profile?.displayName}
        handle={profile?.handle}
      />
      <span className="flex min-w-0 flex-col">
        <span className="font-medium break-words">
          {profile?.displayName ?? profile?.handle ?? fallbackName}
        </span>
        {profile?.displayName ? (
          <span className="text-sm text-muted-foreground break-words">
            {profile.handle}
          </span>
        ) : null}
        {children}
      </span>
    </span>
  );
}
