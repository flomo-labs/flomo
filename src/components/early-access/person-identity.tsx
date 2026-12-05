import { profileInitials } from "@/app/_profile/initials";
import type { ProfileSummary } from "@/domain/early-access/ports";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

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
      <Avatar>
        {profile?.avatarUrl ? (
          <AvatarImage src={profile.avatarUrl} alt="" />
        ) : null}
        <AvatarFallback>
          {profileInitials(profile?.displayName, profile?.handle)}
        </AvatarFallback>
      </Avatar>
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
