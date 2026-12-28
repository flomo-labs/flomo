"use client";

import { Icon } from "@/components/icon";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconButton } from "@/components/ui/icon-button";

// Navigation API (`window.navigation`), ainda fora dos tipos do TypeScript.
// `canGoBack` só considera as entradas do próprio site na aba: chegando de
// outro site ou por link direto, é falso.
type NavigationLike = { canGoBack?: boolean };

function canGoBackInApp(): boolean {
  const navigation = (window as Window & { navigation?: NavigationLike })
    .navigation;
  return navigation?.canGoBack === true;
}

// Voltar das telas de detalhe e de texto (#150); as telas raiz da navegação
// (Seguintes, Descobrir, Biblioteca, Perfil) não têm. Volta à tela anterior
// do app; sem tela anterior do app (link aberto direto, aba nova, vindo de
// outro site, ou navegador sem a Navigation API), leva ao `fallbackHref`,
// a tela-pai de quem usa. É um link de verdade: funciona sem JavaScript, que
// só troca o clique por "voltar". Sempre em ícone (círculo só com a seta),
// na linha do título (#320, #573).
export function BackLink({ fallbackHref = "/" }: { fallbackHref?: string }) {
  const router = useRouter();
  const onClick = (event: React.MouseEvent) => {
    if (canGoBackInApp()) {
      event.preventDefault();
      router.back();
    }
  };
  return (
    <IconButton
      className="shrink-0"
      aria-label="Voltar"
      render={<Link href={fallbackHref} prefetch={false} />}
      nativeButton={false}
      onClick={onClick}
    >
      <Icon name="chevronForward" className="-translate-x-[0.5px] rotate-180" />
    </IconButton>
  );
}
