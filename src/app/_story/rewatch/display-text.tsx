import { CONTENT_WIDTH, px } from "./scale";

// Largura de uma letra da Archivo Expanded ExtraBold, em parte do tamanho.
const LETTER = 0.8;

// Título ou número em tipografia de capa, como o `RewatchDisplay` da tela: a
// palavra mais comprida define o teto do tamanho, e `\n` quebra a linha.
export function DisplayText({
  children,
  size,
  color,
  width = CONTENT_WIDTH,
}: {
  children: string;
  // Em pontos do quadro.
  size: number;
  color?: string;
  width?: number;
}) {
  const longest = Math.max(...children.split(/[\s-]+/).map((w) => w.length), 1);
  const fontSize = Math.min(px(size), Math.floor(width / (longest * LETTER)));
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        fontFamily: "Archivo Expanded",
        fontSize,
        lineHeight: 1.05,
        letterSpacing: "-0.02em",
        color,
      }}
    >
      {children.split("\n").map((line, i) => (
        <span key={i}>{line}</span>
      ))}
    </div>
  );
}
