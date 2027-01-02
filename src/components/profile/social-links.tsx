import type { SocialNetwork } from "@/contracts/profile";
import { Button } from "@/components/ui/button";
import { SocialIcon } from "./social-icon";

export type SocialLinkItem = {
  network: SocialNetwork;
  // Endereço https montado a partir do nome de usuário na rede.
  href: string;
  // Nome da rede (texto visível).
  label: string;
  // Rótulo acessível completo (rede, nome de usuário e aviso de nova aba).
  ariaLabel: string;
};

// Links de redes sociais do perfil (#631): botões de contorno suave (o `outline` padrão, `border-foreground/20`; o ícone em `foreground` é quem garante o contraste) só com o logo da
// rede (o nome fica no `aria-label` e no `title`), em linha que quebra. Abrem em outra aba, sem `opener` nem `referrer`;
// `nofollow ugc` porque o endereço vem de uma pessoa. Sem links, não
// desenha nada.
export function SocialLinks({
  links,
  listLabel,
  className,
}: {
  links: SocialLinkItem[];
  listLabel: string;
  className?: string;
}) {
  if (links.length === 0) return null;
  return (
    <ul
      aria-label={listLabel}
      // Abaixo de 360px os seis cabem numa linha só, sem vão.
      className={`flex flex-wrap gap-2 max-[359px]:justify-between max-[359px]:gap-0 ${className ?? ""}`}
    >
      {links.map((link) => (
        <li key={link.href}>
          <Button
            variant="outline"
            size="icon-sm"
            nativeButton={false}
            render={
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer nofollow ugc"
                aria-label={link.ariaLabel}
                title={link.label}
              />
            }
          >
            <SocialIcon network={link.network} className="size-5" />
          </Button>
        </li>
      ))}
    </ul>
  );
}
