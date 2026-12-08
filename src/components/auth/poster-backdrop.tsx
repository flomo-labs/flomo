import { Poster } from "@/components/catalog/poster";

// Mosaico parado de pôsteres no fundo das telas de conta, em opacidade baixa
// (para não competir com o formulário). No desktop ocupa a metade de baixo da
// tela e some em degradê rumo ao topo; no celular fica na metade de CIMA e some
// rumo a baixo (o Safari do iPhone não pinta a página atrás da barra de
// endereço flutuante, então embaixo sobrava um vão liso, #684). Usa os pôsteres da landing, no mesmo tamanho
// (`w342`), então o navegador reaproveita as imagens que já baixou. Sem
// movimento, com as colunas pares um pouco mais baixas (descasadas, como na
// landing), escondido de leitores de tela e sem capturar toques. As imagens
// são preguiçosas: o que está escondido (celular mostra só 8) não baixa.
const COUNT = 16;

export function PosterBackdrop({ posters }: { posters: string[] }) {
  return (
    <div
      aria-hidden
      className="auth-backdrop pointer-events-none absolute inset-x-0 top-0 z-0 h-1/2 md:top-auto md:bottom-0 overflow-hidden opacity-30"
    >
      {/* Levemente inclinado como o da landing; mais largo que a tela para as
          pontas da inclinação não deixarem vão. */}
      <div className="absolute -inset-x-12 -top-10 grid origin-top rotate-6 md:top-auto md:-bottom-10 md:origin-bottom grid-cols-4 gap-3 px-3 md:grid-cols-8 md:gap-4 md:px-4">
        {Array.from({ length: COUNT }, (_, i) => (
          <div key={i} className="even:translate-y-10 max-md:nth-[n+9]:hidden">
            <Poster path={posters[i % posters.length]} size="w342" alt="" />
          </div>
        ))}
      </div>
    </div>
  );
}
