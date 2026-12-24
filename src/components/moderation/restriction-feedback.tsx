import Link from "next/link";
import { toast } from "sonner";

// Retorno de uma ação recusada por conta suspensa ou banida (#814). O servidor
// manda `ACCOUNT_RESTRICTED` com a mensagem "Sua conta está suspensa até ...";
// aqui fica o caminho até os avisos da moderação, onde estão o motivo e a
// contestação. Um só lugar para os textos e o destino, usado por todas as telas
// que escrevem (comentar, seguir, denunciar, perfil).
export const ACCOUNT_RESTRICTED_CODE = "ACCOUNT_RESTRICTED";
export const NOTICES_HREF = "/avisos-da-moderacao";
const NOTICES_LABEL = "Ver avisos da moderação";

export const isRestricted = (error: { code: string }) =>
  error.code === ACCOUNT_RESTRICTED_CODE;

// Toast de erro; na restrição, o botão leva aos avisos.
export function toastActionError(
  error: { code: string; message: string },
  fallback: string,
  router: { push: (href: string) => void },
) {
  const message = error.message || fallback;
  if (!isRestricted(error)) {
    toast.error(message);
    return;
  }
  toast.error(message, {
    action: { label: NOTICES_LABEL, onClick: () => router.push(NOTICES_HREF) },
  });
}

// Link para os avisos, depois da mensagem de erro em linha.
export function RestrictionLink() {
  return (
    <Link href={NOTICES_HREF} className="ml-1 underline underline-offset-4">
      {NOTICES_LABEL}
    </Link>
  );
}
