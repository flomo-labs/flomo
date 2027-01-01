import Image from "next/image";
import { tmdbImageUrl } from "@/infra/catalog/tmdb/images";

// Imagem de fundo de cabeçalho (#667): o frame do episódio ou o quadro do
// título (CDN do TMDB; o otimizador do Next não entra) com um véu por cima. O
// véu acompanha o tema, então o texto mantém o contraste no claro e no escuro.
// `veil="page"` (telas do título e do episódio, #1217) dissolve a imagem no
// fundo da página em cima e embaixo; `surface` (folha dos Seguintes) dissolve
// na cor da superfície. Decorativa (`alt=""`). Sem imagem não renderiza nada.
// Vai como primeiro filho de um contêiner `relative overflow-hidden`; o
// conteúdo vem depois, com `relative`. `wide` é para cabeçalho na largura toda
// da tela (título, #665): de `lg` em diante a imagem vem em w1280 e carrega com
// prioridade, por ser o maior elemento. Só vale para quadro de filme ou série,
// porque o frame de episódio não tem esse tamanho no TMDB.
export function EpisodeStillBackdrop({
  path,
  wide = false,
  veil = "surface",
}: {
  path: string | null;
  wide?: boolean;
  veil?: "surface" | "page";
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
      {veil === "page" ? (
        <>
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 via-45% to-transparent to-75% dark:to-100%" />
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-background/20 to-transparent dark:from-background/50 lg:hidden" />
        </>
      ) : (
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/80 via-50% to-transparent" />
      )}
    </div>
  );
}
