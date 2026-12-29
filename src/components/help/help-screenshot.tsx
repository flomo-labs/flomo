import Image from "next/image";

// Imagem de um trecho da interface na Ajuda, uma por tema (a classe `.dark`
// do app escolhe qual aparece). Já vem no tamanho certo do repositório, então
// não passa pelo otimizador de imagens.
export function HelpScreenshot({
  id,
  alt,
  width,
  height,
}: {
  id: string;
  alt: string;
  width: number;
  height: number;
}) {
  const themes = [
    ["claro", "dark:hidden"],
    ["escuro", "hidden dark:block"],
  ] as const;
  return (
    <>
      {themes.map(([theme, className]) => (
        <Image
          key={theme}
          src={`/ajuda/${id}-${theme}.png`}
          alt={alt}
          width={width}
          height={height}
          unoptimized
          className={`${className} h-auto w-full max-w-sm self-center rounded-field border border-border`}
        />
      ))}
    </>
  );
}
