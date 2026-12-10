import { profileInitials } from "@/app/_profile/initials";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { FriendShelfFriend } from "@/domain/activity/friend-shelves-ports";

// Fotos de até 3 amigos, sobrepostas, para ficar sobre o canto do pôster (ao
// estilo do Apple Music). Decorativo: o texto "N amigos" abaixo do pôster diz
// quantos são.
export function FriendAvatars({
  friends,
}: {
  friends: readonly FriendShelfFriend[];
}) {
  if (friends.length === 0) return null;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute right-1.5 bottom-1.5 flex -space-x-2"
    >
      {friends.slice(0, 3).map((f) => (
        <Avatar key={f.id} size="sm" className="ring-2 ring-background">
          {f.avatarUrl ? <AvatarImage src={f.avatarUrl} alt="" /> : null}
          <AvatarFallback>
            {profileInitials(f.displayName, f.handle)}
          </AvatarFallback>
        </Avatar>
      ))}
    </span>
  );
}
