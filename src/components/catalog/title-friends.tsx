import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getTitleFriends } from "@/app/_activity/title-friends";
import { profileInitials } from "@/app/_profile/initials";
import { SectionHeader } from "@/components/section-header";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatStars } from "@/domain/rating/format";

// "N amigos assistiram" na tela do título (#724, ADR-005): avatares de quem a
// pessoa segue e já marcou o título, com a nota quando o amigo compartilha
// notas. Some sem dados e sem a funcionalidade liberada (decisão do banco).
export async function TitleFriends({ titleId }: { titleId: string }) {
  const data = await getTitleFriends(titleId);
  if (!data) return null;
  const t = await getTranslations("TitleFriends");

  return (
    <section
      className="flex flex-col gap-3"
      aria-labelledby="amigos-assistiram"
    >
      <SectionHeader
        id="amigos-assistiram"
        title={t("title", { count: data.total })}
      />
      <ul className="flex flex-wrap gap-3">
        {data.friends.map((friend) => {
          const name = friend.displayName ?? friend.handle;
          return (
            <li key={friend.id}>
              <Link
                href={`/@${friend.handle}`}
                className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 hover:bg-muted"
              >
                <Avatar>
                  {friend.avatarUrl ? (
                    <AvatarImage src={friend.avatarUrl} alt="" />
                  ) : null}
                  <AvatarFallback>
                    {profileInitials(friend.displayName, friend.handle)}
                  </AvatarFallback>
                </Avatar>
                <span className="flex flex-col leading-tight">
                  <span className="text-sm font-medium break-words">
                    {name}
                  </span>
                  {friend.halfStars !== null ? (
                    <span className="text-caption text-muted-foreground">
                      {t("rating", { stars: formatStars(friend.halfStars) })}
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {data.total > data.friends.length ? (
        <p className="text-sm text-muted-foreground">
          {t("more", { count: data.total - data.friends.length })}
        </p>
      ) : null}
    </section>
  );
}
