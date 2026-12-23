"use client";

import { useCallback, useRef, useState } from "react";
import type { CaptchaHandle } from "./captcha-field";

export const CAPTCHA_PENDING_MESSAGE =
  "Aguarde a verificação de segurança terminar e tente de novo.";
export const CAPTCHA_FAILED_MESSAGE =
  "A verificação de segurança falhou. Tente de novo.";

// Estado do `CaptchaField` num formulário. `ready` é falso só enquanto a
// verificação está ligada e ainda não devolveu o token.
export function useCaptcha() {
  const ref = useRef<CaptchaHandle>(null);
  const [token, setToken] = useState("");
  const reset = useCallback(() => ref.current?.reset(), []);
  const enabled = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  return {
    token: token || undefined,
    ready: !enabled || token !== "",
    reset,
    fieldProps: { ref, onToken: setToken },
  };
}
