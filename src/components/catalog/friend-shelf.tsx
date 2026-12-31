import { getTranslations } from "next-intl/server";
import { FriendAvatars } from "@/components/catalog/friend-avatars";
import { TitleShelf } from "@/components/catalog/title-shelf";
import type { FriendShelfItem } from "@/domain/activity/friend-shelves-ports";
import { formatAverageStars } from "@/domain/rating/format";

// Prateleira de pôsteres de amigos (#723): como a `Shelf`, mas os títulos já
// vêm do banco (id interno), com quantos amigos assistiram e, na de bem
// avaliados, a média das notas deles.
export async function FriendShelf({
  items,
  showAverage = false,
}: {
  items: FriendShelfItem[];
  showAverage?: boolean;
}) {
  const t = await getTranslations("FriendShelves");
  const title = await getTranslations("Title");
  return (
    <TitleShelf
      items={items.map((item) => ({
        ...item,
        posterAlt: title("poster", { title: item.name }),
        overlay: <FriendAvatars friends={item.friends} />,
        children: (
          <span className="-mt-1 text-xs leading-tight text-muted-foreground">
            {showAverage && item.avgHalfStars !== null
              ? t("average", {
                  stars: formatAverageStars(item.avgHalfStars),
                  count: item.friendCount,
                })
              : t("friends", { count: item.friendCount })}
          </span>
        ),
      }))}
    />
  );
}
