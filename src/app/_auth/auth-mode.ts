export type AuthMode = "signIn" | "signUp";

// `?modo=criar` abre /entrar já na aba de criar conta; qualquer outro valor
// (ou nenhum) abre na de entrar.
export function authModeFromParam(
  param: string | string[] | undefined,
): AuthMode {
  return param === "criar" ? "signUp" : "signIn";
}

// Só confere se as duas senhas digitadas são iguais. Não diz nada sobre contas
// existentes (a regra de segurança do cadastro continua no servidor).
export function passwordsMatch(
  password: string,
  confirmation: string,
): boolean {
  return password === confirmation;
}

export type AuthFieldErrors = {
  email?: string;
  password?: string;
  confirmPassword?: string;
};

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Confere os campos antes de enviar, no lugar do balão padrão do navegador
// ("Preencha este campo."): a mensagem aparece junto do campo, diz o que
// fazer e é a mesma em qualquer navegador. Só olha o formato digitado; nunca
// diz nada sobre contas existentes (isso continua no servidor).
export function validateAuthFields(
  values: { email: string; password: string; confirmPassword?: string },
  mode: AuthMode,
): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  const email = values.email.trim();
  if (!email) errors.email = "Informe seu e-mail.";
  else if (!EMAIL_SHAPE.test(email))
    errors.email = "Esse e-mail não parece válido. Confira o @ e o domínio.";

  if (!values.password) errors.password = "Informe sua senha.";
  else if (mode === "signUp" && values.password.length < 8)
    errors.password = "Use pelo menos 8 caracteres.";

  if (mode === "signUp") {
    const confirmation = values.confirmPassword ?? "";
    if (!confirmation) errors.confirmPassword = "Repita a senha.";
    else if (!passwordsMatch(values.password, confirmation))
      errors.confirmPassword = "As senhas não são iguais.";
  }
  return errors;
}
