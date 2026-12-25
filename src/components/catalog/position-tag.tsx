// Etiqueta magenta das linhas de Seguintes: a posição do episódio ("T2:E4") ou,
// em "Em breve", "Filme".
export function PositionTag({ children }: { children: string }) {
  return (
    <span className="shrink-0 rounded-full bg-accent-text/12 px-2 py-0.5 text-xs font-bold text-accent-text">
      {children}
    </span>
  );
}
