import Image from "next/image";
import { tmdbImageUrl } from "@/infra/catalog/tmdb/images";

// Fundo do cabeçalho da tela de episódio (#667): o frame do episódio (CDN do
// TMDB, w780; o otimizador do Next não entra) com um véu na cor da superfície
// por cima. Como o véu acompanha o tema, o texto do cabeçalho mantém o
// contraste no claro e no escuro. Decorativo (`alt=""`). Sem imagem não
// renderiza nada e o `Card` `highlight` segue com o degradê. Vai como primeiro
// filho de um contêiner `relative overflow-hidden`; o conteúdo vem depois, com
// `relative`.
export function EpisodeStillBackdrop({ path }: { path: string | null }) {
  const src = tmdbImageUrl(path, "w780");
  if (!src) return null;
  return (
    <div
      aria-hidden
      className="absolute inset-0 overflow-hidden rounded-[inherit]"
    >
      <Image
        src={src}
        alt=""
        fill
        sizes="(min-width: 1024px) 40rem, 100vw"
        unoptimized
        className="object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-surface/90 via-surface/80 via-50% to-transparent" />
    </div>
  );
}
