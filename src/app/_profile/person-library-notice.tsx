import { EmptyState } from "@/components/empty-state";
import { EmptyTv } from "@/components/illustrations/empty-tv";

// Biblioteca de outra pessoa sem nada a mostrar (fechada ou vazia). Só o
// título: a resposta negada não explica o motivo (#757).
export function PersonLibraryNotice({ title }: { title: string }) {
  return <EmptyState title={title} icon={<EmptyTv className="size-28" />} />;
}
