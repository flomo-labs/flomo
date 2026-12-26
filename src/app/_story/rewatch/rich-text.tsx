import { px } from "./scale";

// Frase com trechos em negrito, marcados com `**`. O gerador não quebra linha
// entre elementos de pesos diferentes, então cada palavra é um elemento.
export function RichText({
  children,
  size,
}: {
  children: string;
  size: number;
}) {
  const words = children.split("**").flatMap((part, i) =>
    part
      .split(/(?<=\s)/)
      .filter((word) => word !== "")
      .map((text) => ({ text, bold: i % 2 === 1 })),
  );
  return (
    <div style={{ display: "flex", flexWrap: "wrap", fontSize: px(size) }}>
      {words.map((word, i) => (
        <span
          key={i}
          style={{ whiteSpace: "pre", fontWeight: word.bold ? 800 : 500 }}
        >
          {word.text}
        </span>
      ))}
    </div>
  );
}
