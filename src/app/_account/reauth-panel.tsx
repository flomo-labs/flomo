"use client";

import { useState, useTransition } from "react";
import { CaptchaField } from "@/components/auth/captcha-field";
import {
  CAPTCHA_FAILED_MESSAGE,
  useCaptcha,
} from "@/components/auth/use-captcha";
import { GoogleButton } from "@/components/google-button";
import { Button } from "@/components/ui/button";
import {
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { SignInMethod } from "@/domain/account/ports";
import {
  reauthenticateWithGoogle,
  reauthenticateWithPassword,
  type PasswordReauthState,
} from "../_auth/actions";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

const PASSWORD_ERRORS: Record<
  NonNullable<PasswordReauthState["error"]>,
  string
> = {
  INVALID_PASSWORD: "Senha incorreta. Tente de novo.",
  RATE_LIMITED: RATE_LIMITED_MESSAGE,
  CAPTCHA_FAILED: CAPTCHA_FAILED_MESSAGE,
  UNAUTHENTICATED: "Sua sessão expirou. Entre de novo.",
  UNKNOWN: "Não foi possível confirmar. Tente de novo.",
};

type Props = {
  methods: SignInMethod[];
  // O que exige a entrada recente, em uma frase que cabe em "… exige uma
  // entrada recente": "a exclusão", "apagar o histórico".
  subject: string;
  // Id do campo de senha (único na página).
  fieldId: string;
  // Para onde o Google devolve a pessoa (a página volta já pedindo a
  // confirmação de novo).
  returnPath: string;
  // Chamado com a senha confirmada: repete a ação que pediu a nova entrada.
  onReauthenticated: () => Promise<void>;
};

// Nova entrada dentro de um diálogo destrutivo (REAUTH_REQUIRED): senha para
// quem tem e-mail e Google para quem tem Google (#200). Usada na exclusão da
// conta e em "Apagar meu histórico" (#878).
export function ReauthPanel({
  methods,
  subject,
  fieldId,
  returnPath,
  onReauthenticated,
}: Props) {
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const captcha = useCaptcha();
  const hasPassword = methods.includes("email");
  const hasGoogle = methods.includes("google") || !hasPassword;

  // Senha confirmada: a sessão foi renovada, então repete a ação.
  function confirmWithPassword(token = captcha.token) {
    if (!token && captcha.hold(confirmWithPassword)) return;
    startTransition(async () => {
      const reauth = await reauthenticateWithPassword(password, token);
      captcha.reset();
      if (reauth.error) {
        setPasswordError(PASSWORD_ERRORS[reauth.error]);
        return;
      }
      setPasswordError(null);
      setPassword("");
      await onReauthenticated();
    });
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {hasPassword ? "Confirme sua senha" : "Entre de novo para confirmar"}
        </DialogTitle>
        <DialogDescription>
          {hasPassword
            ? `Por segurança, ${subject} exige uma entrada recente. Digite sua senha para continuar.`
            : `Por segurança, ${subject} exige uma entrada recente. Entre com o Google e confirme de novo.`}
        </DialogDescription>
      </DialogHeader>
      <DialogBody>
        {hasPassword ? (
          <form
            id={`${fieldId}-form`}
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              confirmWithPassword();
            }}
          >
            <FormField
              id={fieldId}
              label="Senha"
              error={captcha.message ?? passwordError}
            >
              {(control) => (
                <Input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  {...control}
                />
              )}
            </FormField>
            <CaptchaField {...captcha.fieldProps} />
          </form>
        ) : null}
        {hasGoogle ? (
          <form id={`${fieldId}-google`} action={reauthenticateWithGoogle}>
            <input type="hidden" name="next" value={returnPath} />
          </form>
        ) : null}
      </DialogBody>
      {/* Um rodapé só: os botões ficam fora dos formulários e os acionam
          pelo atributo `form`. */}
      <DialogFooter className="sm:flex-wrap">
        {hasPassword ? (
          <Button
            type="submit"
            form={`${fieldId}-form`}
            variant="destructive"
            disabled={password.length === 0 || pending || captcha.waiting}
          >
            {captcha.waiting
              ? "Verificando…"
              : pending
                ? "Confirmando…"
                : "Confirmar e continuar"}
          </Button>
        ) : null}
        {hasGoogle ? (
          <GoogleButton form={`${fieldId}-google`}>
            Continuar com o Google
          </GoogleButton>
        ) : null}
      </DialogFooter>
    </>
  );
}
