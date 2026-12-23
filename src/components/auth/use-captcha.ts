"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CaptchaHandle } from "./captcha-field";

export const CAPTCHA_SLOW_MESSAGE =
  "A verificação de segurança demorou demais. Recarregue a página e tente de novo.";
export const CAPTCHA_FAILED_MESSAGE =
  "A verificação de segurança falhou. Tente de novo.";

// Quanto o envio espera pelo token antes de desistir.
export const CAPTCHA_WAIT_MS = 30_000;

// Estado do `CaptchaField` num formulário. A verificação pode levar alguns
// segundos: quem envia antes dela terminar chama `hold`, o botão fica em
// `waiting` e o envio sai sozinho quando o token chega.
export function useCaptcha() {
  const ref = useRef<CaptchaHandle>(null);
  const queued = useRef<((token: string) => void) | null>(null);
  const [token, setToken] = useState("");
  const [held, setHeld] = useState(false);
  const [slow, setSlow] = useState(false);
  const enabled = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const waiting = held && token === "";

  // No efeito, e não no retorno do Turnstile: o campo escondido já tem o token.
  useEffect(() => {
    const send = queued.current;
    if (!token || !send) return;
    queued.current = null;
    send(token);
  }, [token]);

  const cancel = useCallback(() => {
    queued.current = null;
    setHeld(false);
    setSlow(false);
  }, []);

  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => {
      cancel();
      setSlow(true);
    }, CAPTCHA_WAIT_MS);
    return () => clearTimeout(timer);
  }, [waiting, cancel]);

  const reset = useCallback(() => {
    cancel();
    ref.current?.reset();
  }, [cancel]);

  // Sem token ainda: guarda o envio e devolve `true`.
  function hold(send: (token: string) => void) {
    if (!enabled || token) return false;
    queued.current = send;
    setSlow(false);
    setHeld(true);
    return true;
  }

  return {
    token: token || undefined,
    waiting,
    message: slow && !token ? CAPTCHA_SLOW_MESSAGE : null,
    hold,
    cancel,
    reset,
    fieldProps: { ref, onToken: setToken },
  };
}
