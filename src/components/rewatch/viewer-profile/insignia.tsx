import type { ViewerProfileId } from "@/domain/recap/profile";
import { cn } from "@/lib/utils";
import { INSIGNIAS, type InsigniaTones } from "./insignia-shapes";

// Mistura duas cores hexadecimais. SVG de imagem (cartão, textura do story) não
// entende `color-mix`, então a conta é feita aqui.
function mix(from: string, to: string, amount: number) {
  const channel = (hex: string, i: number) =>
    parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) => {
      const a = channel(from, i);
      return Math.round(a + (channel(to, i) - a) * amount)
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;
}

// Curvas de nível do campo, da borda (mais escura) ao foco (mais clara).
function contours({ deep, mid, light }: InsigniaTones) {
  const edge = mix(deep, mid, 0.62);
  return [
    edge,
    mix(edge, mid, 1 / 3),
    mix(edge, mid, 2 / 3),
    mid,
    mix(mid, light, 1 / 3),
    mix(mid, light, 2 / 3),
  ];
}

// Insígnia de um perfil de espectador, como a de uma casa ou esquadrão. Só
// enfeite: o nome do perfil sempre aparece ao lado.
export function Insignia({
  id,
  className,
}: {
  id: ViewerProfileId;
  className?: string;
}) {
  const { outline, tones, focus, symbol } = INSIGNIAS[id];
  // O mesmo desenho repetido na página usa recortes iguais, então o id do
  // perfil basta.
  const uid = `insignia-${id}`;
  const [x, y] = focus;
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 100"
      className={cn("size-12 shrink-0 overflow-visible", className)}
    >
      <clipPath id={uid}>
        <path d={outline} />
      </clipPath>
      <g clipPath={`url(#${uid})`}>
        {contours(tones).map((color, i) => (
          <path
            key={color}
            d={outline}
            transform={`translate(${x} ${y}) scale(${1 - 0.155 * i}) translate(${-x} ${-y})`}
            fill={color}
          />
        ))}
        <path d={outline} fill="none" stroke={tones.deep} strokeWidth={13} />
        <path d={outline} fill="none" stroke={tones.glow} strokeWidth={6.4} />
      </g>
      {symbol(tones, uid)}
    </svg>
  );
}
