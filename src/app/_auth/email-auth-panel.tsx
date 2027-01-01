"use client";

import {
  useActionState,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { CaptchaField } from "@/components/auth/captcha-field";
import {
  CAPTCHA_FAILED_MESSAGE,
  useCaptcha,
} from "@/components/auth/use-captcha";
import { PageHeader } from "@/components/page-header";
import {
  validateAuthFields,
  type AuthFieldErrors,
  type AuthMode,
} from "./auth-mode";
import { GoogleButton } from "@/components/google-button";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { FieldError } from "@/components/ui/field-error";
import { FormField } from "@/components/ui/form-field";
import { Separator } from "@/components/ui/separator";
import Link from "next/link";
import {
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  type EmailFormState,
} from "./actions";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

type Mode = AuthMode;

const TITLES: Record<Mode, string> = {
  signIn: "Entrar na sua conta",
  signUp: "Criar sua conta",
};

const GOOGLE_LABELS: Record<Mode, string> = {
  signIn: "Entrar com o Google",
  signUp: "Criar conta com o Google",
};

const ERROR_MESSAGES: Record<NonNullable<EmailFormState["error"]>, string> = {
  INVALID_CREDENTIALS: "E-mail ou senha incorretos.",
  INVALID_INPUT:
    "Use um e-mail válido e uma senha com pelo menos 8 caracteres.",
  WEAK_PASSWORD:
    "Use um e-mail válido e uma senha com pelo menos 8 caracteres.",
  RATE_LIMITED: RATE_LIMITED_MESSAGE,
  EMAIL_TAKEN: "Não foi possível concluir. Tente de novo.",
  CAPTCHA_FAILED: CAPTCHA_FAILED_MESSAGE,
  UNKNOWN: "Não foi possível concluir. Tente de novo.",
};

// Falha sem causa conhecida no cadastro (ex.: o e-mail de confirmação não
// saiu). Pede para conferir o endereço sem dizer se ele tem conta.
const SIGN_UP_FAILED =
  "Não foi possível concluir. Confira o e-mail digitado e tente de novo.";

// Entrar e criar conta numa tela só: título, campos e Google mudam conforme o
// modo (o inicial vem de `?modo=criar`; a troca é o botão no fim do cartão).
// E-mail e senha primeiro, Google depois do "ou".
// Cadastro feito troca tudo pelo aviso de confirmação (o e-mail só vale depois
// de abrir o link).
export function EmailAuthPanel({
  next,
  googleError,
  initialMode = "signIn",
  back,
}: {
  next: string;
  googleError?: string;
  initialMode?: Mode;
  // Voltar em ícone, na linha do título.
  back?: ReactNode;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
  const [signInState, signInAction, signInPending] = useActionState(
    signInWithEmail,
    {},
  );
  const [signUpState, signUpAction, signUpPending] = useActionState(
    signUpWithEmail,
    {},
  );
  const captcha = useCaptcha();
  const resetCaptcha = captcha.reset;
  // O token vale uma vez: cada resposta do servidor pede outro.
  useEffect(() => resetCaptcha(), [signInState, signUpState, resetCaptcha]);
  const [dismissed, setDismissed] = useState<EmailFormState | null>(null);
  const isSignUp = mode === "signUp";
  const state = isSignUp ? signUpState : signInState;
  const pending = isSignUp ? signUpPending : signInPending;

  if (signUpState.confirmationSent && dismissed !== signUpState) {
    return (
      <div className="flex flex-col items-start gap-3" role="status">
        <PageHeader back={back} title="Confira seu e-mail" />
        <Icon name="mail" className="size-8 text-accent-text" />
        <p className="text-sm text-muted-foreground break-words">
          Se <strong className="font-semibold">{email}</strong> puder ser usado,
          enviamos um link para ativar a conta. Abra o link para continuar.
        </p>
        <Button variant="outline" onClick={() => setDismissed(signUpState)}>
          Voltar
        </Button>
      </div>
    );
  }

  const error =
    captcha.message ??
    (state.error
      ? isSignUp && state.error === "UNKNOWN"
        ? SIGN_UP_FAILED
        : ERROR_MESSAGES[state.error]
      : googleError);

  function clearError(field: keyof AuthFieldErrors) {
    setFieldErrors((current) =>
      current[field] ? { ...current, [field]: undefined } : current,
    );
  }

  // Confere os campos antes de enviar (o formulário tem `noValidate`, então
  // não aparece o balão do navegador). Com erro, cancela o envio (em vez de
  // tratar no `action`, que faria o React limpar os campos de senha), mostra
  // a mensagem junto de cada campo e leva o foco ao primeiro com problema.
  function validate(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const errors = validateAuthFields(
      {
        email: String(data.get("email") ?? ""),
        password: String(data.get("password") ?? ""),
        confirmPassword: String(data.get("confirmPassword") ?? ""),
      },
      mode,
    );
    setFieldErrors(errors);
    const first = (["email", "password", "confirmPassword"] as const).find(
      (field) => errors[field],
    );
    if (first) {
      event.preventDefault();
      (
        event.currentTarget.elements.namedItem(first) as HTMLElement | null
      )?.focus();
    } else {
      const form = event.currentTarget;
      if (captcha.hold(() => form.requestSubmit())) event.preventDefault();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader back={back} title={TITLES[mode]} />
      <form
        action={isSignUp ? signUpAction : signInAction}
        onSubmit={validate}
        noValidate
        className="flex flex-col gap-3"
      >
        <input type="hidden" name="next" value={next} />
        <FormField id="email" label="E-mail" error={fieldErrors.email}>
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
                clearError("email");
              }}
              {...control}
            />
          )}
        </FormField>
        <div className={isSignUp ? "grid gap-3 md:grid-cols-2" : "contents"}>
          <FormField
            id="senha"
            label="Senha"
            error={fieldErrors.password}
            hint={isSignUp ? "Mínimo de 8 caracteres." : undefined}
          >
            {(control) => (
              <PasswordInput
                name="password"
                autoComplete={isSignUp ? "new-password" : "current-password"}
                required
                minLength={isSignUp ? 8 : undefined}
                onChange={() => clearError("password")}
                {...control}
              />
            )}
          </FormField>
          {!isSignUp ? (
            <Link
              href="/esqueci-senha"
              className="-mt-1 self-end py-1 text-sm text-muted-foreground hover:text-foreground"
            >
              Esqueci a senha
            </Link>
          ) : null}
          {isSignUp ? (
            <FormField
              id="confirmar-senha"
              label="Confirmar senha"
              error={fieldErrors.confirmPassword}
            >
              {(control) => (
                <PasswordInput
                  name="confirmPassword"
                  autoComplete="new-password"
                  required
                  onChange={() => clearError("confirmPassword")}
                  {...control}
                />
              )}
            </FormField>
          ) : null}
        </div>
        <CaptchaField {...captcha.fieldProps} />
        <FieldError>{error}</FieldError>
        <Button
          type="submit"
          size="lg"
          className="md:h-12 md:text-base"
          disabled={pending || captcha.waiting}
        >
          {captcha.waiting
            ? "Verificando..."
            : pending
              ? isSignUp
                ? "Criando..."
                : "Entrando..."
              : isSignUp
                ? "Criar conta"
                : "Entrar"}
        </Button>
      </form>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <Separator className="flex-1" />
        ou
        <Separator className="flex-1" />
      </div>
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <GoogleButton className="w-full max-w-none md:h-12 md:text-base">
          {GOOGLE_LABELS[mode]}
        </GoogleButton>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        {isSignUp ? "Já tem conta?" : "Primeira vez no Flomo?"}
      </p>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="-mt-2 md:h-12 md:text-base"
        onClick={() => {
          setFieldErrors({});
          captcha.cancel();
          setMode(isSignUp ? "signIn" : "signUp");
        }}
      >
        {isSignUp ? "Entrar" : "Criar conta"}
      </Button>
    </div>
  );
}
