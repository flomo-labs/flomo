import Image from "next/image";
import { tmdbImageUrl } from "@/infra/catalog/tmdb/images";

// Fundo do cabeçalho da tela de episódio (#667): o frame do episódio (CDN do
// TMDB, w780; o otimizador do Next não entra) com um véu na cor da superfície
// por cima. Como o véu acompanha o tema, o texto do cabeçalho mantém o
// contraste no claro e no escuro. Decorativo (`alt=""`). Sem imagem não
// renderiza nada e o `Card` `highlight` segue com o degradê. Vai como primeiro
// filho de um contêiner `relative overflow-hidden`; o conteúdo vem depois, com
// `relative`. `wide` é para cabeçalho na largura toda da tela (título, #665):
// de `lg` em diante a imagem vem em w1280 e carrega com prioridade, por ser o
// maior elemento. Só vale para quadro de filme ou série, porque o frame de
// episódio não tem esse tamanho no TMDB.
export function EpisodeStillBackdrop({
  path,
  wide = false,
}: {
  path: string | null;
  wide?: boolean;
}) {
  const src = tmdbImageUrl(path, "w780");
  if (!src) return null;
  return (
    <div
      aria-hidden
      className="absolute inset-0 overflow-hidden rounded-[inherit]"
    >
      <picture>
        {wide ? (
          <source
            media="(min-width: 1024px)"
            srcSet={tmdbImageUrl(path, "w1280") ?? undefined}
          />
        ) : null}
        <Image
          src={src}
          alt=""
          fill
          sizes="(min-width: 1024px) 40rem, 100vw"
          unoptimized
          {...(wide ? { loading: "eager", fetchPriority: "high" } : {})}
          className="object-cover"
        />
      </picture>
      <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/80 via-50% to-transparent" />
    </div>
  );
}
