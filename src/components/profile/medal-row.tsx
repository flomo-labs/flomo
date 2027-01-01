import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { Card } from "@/components/ui/card";

// Medalhas do perfil (#1030) numa linha, em miniatura. A linha inteira leva à
// tela de medalhas.
export function MedalRow({
  title,
  href,
  thumbs,
}: {
  title: string;
  href: string;
  thumbs: readonly { id: string; thumb: string }[];
}) {
  return (
    <Card
      interactive
      render={<Link href={href} />}
      className="flex items-center gap-2 py-1.5"
    >
      <span className="min-w-0 flex-1 font-semibold">{title}</span>
      {thumbs.slice(0, 4).map((medal) => (
        <Image
          key={medal.id}
          src={medal.thumb}
          alt=""
          width={192}
          height={192}
          unoptimized
          className="size-touch shrink-0"
        />
      ))}
      <Icon
        name="chevronForward"
        className="size-4 shrink-0 text-muted-foreground"
      />
    </Card>
  );
}
