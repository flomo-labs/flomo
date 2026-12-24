"use client";

import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Ref,
} from "react";

export type CaptchaHandle = { reset: () => void };

// Verificação anti-robô (Cloudflare Turnstile, #338). Sem
// NEXT_PUBLIC_TURNSTILE_SITE_KEY (local, CI e previews) não desenha nada. O
// widget só aparece quando o Turnstile precisa de um toque da pessoa. O token
// vale uma vez só: depois de cada envio, chame `reset`.
export function CaptchaField({
  ref,
  onToken,
}: {
  ref: Ref<CaptchaHandle>;
  onToken: (token: string) => void;
}) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const widget = useRef<TurnstileInstance>(null);
  const [token, setToken] = useState("");
  const [interactive, setInteractive] = useState(false);

  function update(next: string) {
    setToken(next);
    onToken(next);
  }

  // Saiu da tela (diálogo fechado, troca de tela): o token vai junto.
  useEffect(() => () => onToken(""), [onToken]);

  useImperativeHandle(ref, () => ({
    reset() {
      update("");
      widget.current?.reset();
    },
  }));

  if (!siteKey) return null;

  return (
    // Invisível, fica fora do fluxo para não abrir um vão no formulário.
    <div className={interactive ? "w-full" : "absolute"}>
      <input type="hidden" name="captchaToken" value={token} />
      <Turnstile
        ref={widget}
        siteKey={siteKey}
        options={{
          appearance: "interaction-only",
          language: "pt-br",
          size: "flexible",
          responseField: false,
          // O tema é o do app (classe em <html>), não o do sistema.
          theme:
            typeof document !== "undefined" &&
            document.documentElement.classList.contains("dark")
              ? "dark"
              : "light",
        }}
        onSuccess={update}
        onExpire={() => update("")}
        onError={() => update("")}
        onBeforeInteractive={() => setInteractive(true)}
        onAfterInteractive={() => setInteractive(false)}
      />
    </div>
  );
}
