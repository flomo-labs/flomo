import { Poster } from "@/components/catalog/poster";

// Mosaico parado de pôsteres no fundo das telas de conta: ocupa a metade de
// baixo da tela, em opacidade baixa (para não competir com o formulário) e
// some em degradê rumo ao topo. Usa os pôsteres da landing, no mesmo tamanho
// (`w342`), então o navegador reaproveita as imagens que já baixou. Sem
// movimento, com as colunas pares um pouco mais baixas (descasadas, como na
// landing), escondido de leitores de tela e sem capturar toques. As imagens
// são preguiçosas: o que está escondido (celular mostra só 8) não baixa.
// A caixa avança 6rem abaixo da tela (`-bottom-24`): no Safari do iPhone a barra
// flutuante de endereço fica sobre uma faixa em que `bottom-0` não alcança, e o
// mosaico terminava acima dela, deixando um vão liso.
const COUNT = 16;

export function PosterBackdrop({ posters }: { posters: string[] }) {
  return (
    <div
      aria-hidden
      className="auth-backdrop pointer-events-none fixed inset-x-0 -bottom-24 z-0 h-[calc(50%+6rem)] overflow-hidden opacity-30"
    >
      {/* Levemente inclinado como o da landing; mais largo que a tela para as
          pontas da inclinação não deixarem vão. */}
      <div className="absolute -inset-x-12 -bottom-10 grid origin-bottom rotate-6 grid-cols-4 gap-3 px-3 md:grid-cols-8 md:gap-4 md:px-4">
        {Array.from({ length: COUNT }, (_, i) => (
          <div key={i} className="even:translate-y-10 max-md:nth-[n+9]:hidden">
            <Poster path={posters[i % posters.length]} size="w342" alt="" />
          </div>
        ))}
      </div>
    </div>
  );
}
