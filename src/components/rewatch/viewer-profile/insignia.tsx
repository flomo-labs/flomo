import Image from "next/image";
import type { ViewerProfileId } from "@/domain/recap/profile";
import { cn } from "@/lib/utils";

// Pontos de cada arquivo em `public/insignias`, já para tela de alta densidade.
const PIXELS = { sm: 192, lg: 384 };

export const insigniaUrl = (id: ViewerProfileId, size: keyof typeof PIXELS) =>
  `/insignias/${id}-${PIXELS[size]}.webp`;

// Insígnia de um perfil de espectador, como a de uma casa ou esquadrão: um
// broche de metal e esmalte. `lg` é para mais de 64 pontos na tela. Só enfeite:
// o nome do perfil sempre aparece ao lado.
export function Insignia({
  id,
  size = "sm",
  className,
}: {
  id: ViewerProfileId;
  size?: keyof typeof PIXELS;
  className?: string;
}) {
  return (
    <Image
      src={insigniaUrl(id, size)}
      alt=""
      width={PIXELS[size]}
      height={PIXELS[size]}
      unoptimized
      className={cn("size-12 shrink-0", className)}
    />
  );
}
