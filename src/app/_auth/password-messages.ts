// Mensagens das telas de senha nova (redefinir, trocar, adicionar e-mail).
import { CAPTCHA_FAILED_MESSAGE } from "@/components/auth/use-captcha";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

export const PASSWORD_HINT = "Mínimo de 8 caracteres.";

export const PASSWORD_ERRORS = {
  INVALID_PASSWORD: "Use uma senha com pelo menos 8 caracteres.",
  PASSWORD_MISMATCH: "As senhas não são iguais.",
  SAME_PASSWORD: "A senha nova precisa ser diferente da atual.",
  RATE_LIMITED: RATE_LIMITED_MESSAGE,
  CAPTCHA_FAILED: CAPTCHA_FAILED_MESSAGE,
  UNAUTHENTICATED: "Sua sessão expirou. Entre de novo.",
  UNKNOWN: "Não foi possível concluir. Tente de novo.",
} as const;
