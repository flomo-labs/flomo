import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { BackLink } from "@/components/back-link";
import { ForgotPasswordForm } from "../_auth/forgot-password-form";

export const metadata: Metadata = { title: "Esqueci a senha · Flomo" };

export default function EsqueciSenhaPage() {
  return (
    <AuthShell>
      <ForgotPasswordForm back={<BackLink fallbackHref="/entrar" />} />
    </AuthShell>
  );
}
