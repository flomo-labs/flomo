"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { notices } from "@/content/notices";
import { listFeatures } from "@/domain/early-access/early-access";
import type { SendNoticeEmailsResult } from "@/domain/email/send-notice-emails";
import { fail, ok, type Result } from "@/domain/result";
import { createEarlyAccessRepository } from "@/infra/db/early-access-repository";
import { withUser } from "@/infra/db/client";
import { planNoticeEmail } from "@/infra/email/notice-emails";
import { getCurrentUser, type CurrentUser } from "../_auth/session";
import { loadRoles } from "../_early-access/admin";
import { deliverNotice } from "./delivery";

// Envio do aviso por e-mail pelo admin. Server Actions aceitam POST direto,
// então cada ação confere o cargo antes de qualquer envio.

export type NoticeEmailActionResult = Result<
  SendNoticeEmailsResult,
  "UNAUTHENTICATED" | "FORBIDDEN" | "INVALID_INPUT" | "NOT_RELEASED" | "FAILED"
>;

const input = z.object({ noticeId: z.string().min(1).max(64) });

async function isReleased(user: CurrentUser, noticeId: string) {
  const feature = notices.find((n) => n.id === noticeId)?.feature;
  if (!feature) return true;
  const result = await withUser(user.claims, (tx) =>
    listFeatures({ earlyAccess: createEarlyAccessRepository(tx) }),
  );
  return (
    result.ok &&
    result.value.features.some((f) => f.key === feature && f.state === "all")
  );
}

async function send(
  raw: unknown,
  { onlyMe }: { onlyMe: boolean },
): Promise<NoticeEmailActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  }
  if (!(await loadRoles()).includes("admin")) {
    return fail("FORBIDDEN", "Só quem administra pode fazer isto.");
  }
  const parsed = input.safeParse(raw);
  const unsubscribeSecret = process.env.EMAIL_UNSUBSCRIBE_SECRET;
  if (!unsubscribeSecret) {
    return fail("FAILED", "EMAIL_UNSUBSCRIBE_SECRET não está definida.");
  }
  const plan = parsed.success
    ? planNoticeEmail(parsed.data.noticeId, {
        unsubscribeSecret,
        onlyUserId: onlyMe ? user.id : undefined,
      })
    : null;
  if (!plan) return fail("INVALID_INPUT", "Aviso sem e-mail definido.");
  // O teste vai só para quem pediu. O envio a todos espera a liberação.
  if (!onlyMe && !(await isReleased(user, plan.audience.noticeId))) {
    return fail(
      "NOT_RELEASED",
      "Libere a funcionalidade para todos antes de enviar.",
    );
  }
  try {
    const result = await deliverNotice(plan);
    revalidatePath("/admin/acesso-antecipado");
    return ok(result);
  } catch (cause) {
    console.error("Falha no envio do aviso por e-mail:", cause);
    Sentry.captureException(cause);
    return fail("FAILED", "Falha no envio.");
  }
}

export async function sendNoticeEmailTest(raw: unknown) {
  return send(raw, { onlyMe: true });
}

// Um lote por chamada: a tela repete até não faltar ninguém.
export async function sendNoticeEmailBatch(raw: unknown) {
  return send(raw, { onlyMe: false });
}
