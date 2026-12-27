import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/app/_auth/session";
import { requireFeature } from "@/app/_early-access/feature";
import { loadExtensionTokens } from "@/app/_extension/queries";
import { formatShortDate } from "@/components/early-access/labels";
import { CreateTokenForm } from "@/components/extension/create-token-form";
import { TokenList } from "@/components/extension/token-list";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { SettingsSection } from "@/components/settings-section";

export const metadata: Metadata = {
  title: "Extensão do navegador · Configurações · Flomo",
};

export default function ExtensaoPage() {
  return (
    <Suspense
      fallback={
        <LoadingRegion className="flex flex-col gap-6">
          <FormSkeleton fields={1} />
          <FormSkeleton fields={2} />
        </LoadingRegion>
      }
    >
      <ExtensionTokens />
    </Suspense>
  );
}

// Tokens da extensão de navegador (#1068), atrás da funcionalidade `extensao`
// até a extensão existir.
async function ExtensionTokens() {
  const user = await requireUser("/configuracoes/extensao");
  await requireFeature("extensao");
  const [tokens, t] = await Promise.all([
    // A falha na leitura não derruba a tela: gerar continua disponível.
    loadExtensionTokens(user).catch((error: unknown) => {
      console.error("Falha ao listar os tokens da extensão", error);
      return null;
    }),
    getTranslations("extensao"),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <SettingsSection
        title={t("connectTitle")}
        description={t("connectDescription")}
      >
        <CreateTokenForm
          labels={{
            nameLabel: t("nameLabel"),
            nameHint: t("nameHint"),
            create: t("create"),
            createdTitle: t("createdTitle"),
            createdDescription: t("createdDescription"),
            tokenLabel: t("tokenLabel"),
            copy: t("copy"),
            copied: t("copied"),
            copyFailed: t("copyFailed"),
            done: t("done"),
            failed: t("failed"),
          }}
        />
      </SettingsSection>
      <SettingsSection
        title={t("listTitle")}
        description={t("listDescription")}
      >
        {tokens === null ? (
          <p role="alert" className="text-sm text-destructive">
            {t("loadFailed")}
          </p>
        ) : (
          <TokenList
            tokens={tokens
              .filter((token) => token.revokedAt === null)
              .map((token) => ({
                id: token.id,
                name: token.name,
                createdAt: formatShortDate(token.createdAt),
                lastUsedAt:
                  token.lastUsedAt && formatShortDate(token.lastUsedAt),
              }))}
            labels={{
              empty: t("empty"),
              createdAt: t.raw("createdAt") as string,
              lastUsedAt: t.raw("lastUsedAt") as string,
              neverUsed: t("neverUsed"),
              revoke: t("revoke"),
              revokeAria: t.raw("revokeAria") as string,
              revokeTitle: t.raw("revokeTitle") as string,
              revokeDescription: t("revokeDescription"),
              cancel: t("cancel"),
              revoked: t("revoked"),
              failed: t("failed"),
            }}
          />
        )}
      </SettingsSection>
    </div>
  );
}
