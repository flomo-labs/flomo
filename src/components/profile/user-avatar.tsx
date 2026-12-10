import { profileInitials } from "@/app/_profile/initials";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

type UserAvatarProps = {
  // Foto do perfil (do Google ou enviada); sem ela, ou se não carregar,
  // aparecem as iniciais.
  avatarUrl?: string | null;
  displayName?: string | null;
  handle?: string | null;
  // Troca as iniciais (ex.: "?" para quem não tem perfil legível).
  initials?: string;
  size?: "default" | "sm" | "lg";
  className?: string;
  fallbackClassName?: string;
};

// Avatar da pessoa em todo o app: foto ou iniciais, nos tamanhos do `Avatar`
// (sm 24px, default `control-sm`, lg `control-lg`; telas que precisam de mais
// passam `className` com `size-*`). Um lugar só para a regra, em vez de
// repetir foto + iniciais em cada lista.
export function UserAvatar({
  avatarUrl,
  displayName,
  handle,
  initials,
  size,
  className,
  fallbackClassName,
}: UserAvatarProps) {
  return (
    <Avatar size={size} className={className}>
      {avatarUrl ? (
        // `no-referrer`: o Google recusa fotos pedidas com certos referrers.
        <AvatarImage src={avatarUrl} alt="" referrerPolicy="no-referrer" />
      ) : null}
      <AvatarFallback className={fallbackClassName}>
        {initials ?? profileInitials(displayName, handle)}
      </AvatarFallback>
    </Avatar>
  );
}
