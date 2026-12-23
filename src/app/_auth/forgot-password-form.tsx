"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { CaptchaField } from "@/components/auth/captcha-field";
import {
  CAPTCHA_FAILED_MESSAGE,
  CAPTCHA_PENDING_MESSAGE,
  useCaptcha,
} from "@/components/auth/use-captcha";
import { Icon } from "@/components/icon";
import { validateAuthFields } from "./auth-mode";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError } from "@/components/ui/field-error";
import { FormField } from "@/components/ui/form-field";
import {
  requestPasswordReset,
  type PasswordResetRequestState,
} from "./actions";

const ERRORS = {
  INVALID_INPUT: "Digite um e-mail válido.",
  RATE_LIMITED: "Muitas tentativas. Aguarde um pouco e tente de novo.",
  CAPTCHA_FAILED: CAPTCHA_FAILED_MESSAGE,
  UNKNOWN: "Não foi possível concluir. Tente de novo.",
} as const;

// Pedir o link para redefinir a senha (#288). Depois do pedido, a tela é
// sempre a mesma, exista conta com o e-mail ou não.
export function ForgotPasswordForm({ back }: { back?: ReactNode }) {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [state, action, pending] = useActionState<
    PasswordResetRequestState,
    FormData
  >(requestPasswordReset, {});
  const captcha = useCaptcha();
  const [captchaPending, setCaptchaPending] = useState(false);
  const resetCaptcha = captcha.reset;
  // O token vale uma vez: cada resposta do servidor pede outro.
  useEffect(() => resetCaptcha(), [state, resetCaptcha]);

  if (state.sent) {
    return (
      <div className="flex flex-col items-start gap-3" role="status">
        <PageHeader back={back} title="Confira seu e-mail" />
        <Icon name="mail" className="size-8 text-accent-text" />
        <p className="text-sm text-muted-foreground break-words">
          Se <strong className="font-semibold">{email}</strong> tiver uma conta,
          enviamos um link para redefinir a senha. Abra o link no mesmo
          navegador em que fez o pedido.
        </p>
        <Button
          variant="outline"
          render={<Link href="/entrar" />}
          nativeButton={false}
        >
          Voltar para entrar
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader back={back} title="Esqueceu a senha?" />
      <p className="text-sm text-muted-foreground">
        Digite o e-mail da sua conta e enviamos um link para criar uma senha
        nova.
      </p>
      <form
        action={action}
        noValidate
        onSubmit={(event) => {
          // Sem o balão do navegador: a mensagem fica junto do campo.
          const { email: error } = validateAuthFields(
            { email, password: "x" },
            "signIn",
          );
          setEmailError(error);
          if (error) {
            event.preventDefault();
            event.currentTarget
              .querySelector<HTMLInputElement>('input[type="email"]')
              ?.focus();
          } else if (!captcha.ready) {
            event.preventDefault();
            setCaptchaPending(true);
          }
        }}
        className="flex flex-col gap-3"
      >
        <FormField id="email" label="E-mail" error={emailError}>
          {(control) => (
            <Input
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setEmailError(undefined);
              }}
              {...control}
            />
          )}
        </FormField>
        <CaptchaField {...captcha.fieldProps} />
        <FieldError>
          {captchaPending && !captcha.ready
            ? CAPTCHA_PENDING_MESSAGE
            : state.error
              ? ERRORS[state.error]
              : null}
        </FieldError>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Enviando..." : "Enviar link"}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Lembrou?{" "}
        <Link
          href="/entrar"
          className="underline underline-offset-4 hover:text-foreground"
        >
          Entrar
        </Link>
      </p>
    </div>
  );
}
