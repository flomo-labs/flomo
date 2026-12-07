import Link from "next/link";
import { Button } from "@/components/ui/button";

// Convite opcional na Biblioteca vazia (#224): leva à tela de importar. Quem
// decide se aparece (funcionalidade liberada) é a tela que o usa.
export function ImportInvite() {
  return (
    <Button
      variant="secondary"
      render={<Link href="/configuracoes/importar" />}
      nativeButton={false}
    >
      Trazer meu histórico de outro serviço
    </Button>
  );
}
