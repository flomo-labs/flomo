import Link from "next/link";
import { Button } from "@/components/ui/button";

// Ação "Buscar pessoas" dos estados vazios da atividade dos amigos (#738):
// leva à busca na aba Usuários.
export function FindPeopleButton({
  label,
  variant,
  onNavigate,
}: {
  label: string;
  variant?: "secondary";
  // Chamado ao seguir o link (a folha do celular se fecha).
  onNavigate?: () => void;
}) {
  return (
    <Button
      variant={variant}
      render={<Link href="/buscar?tipo=pessoas" onClick={onNavigate} />}
      nativeButton={false}
    >
      {label}
    </Button>
  );
}
