"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { UserAvatar } from "@/components/profile/user-avatar";
import { Card } from "@/components/ui/card";

type Identity = {
  displayName: string;
  handle: string;
  avatarUrl: string | null;
};

type Preview = Identity & {
  setDisplayName: (value: string) => void;
  setHandle: (value: string) => void;
  setAvatarUrl: (value: string | null) => void;
};

// Os dois formulários (nome exibido e nome de usuário) são separados, mas o cartão
// "Você aparece assim" mostra os dois ao mesmo tempo: o que se digita num
// campo chega ao cartão por este contexto. Fora do provedor (ex.: /cadastro),
// os formulários seguem normalmente, sem cartão.
const IdentityPreviewContext = createContext<Preview | null>(null);

export function IdentityPreviewProvider({
  initial,
  children,
}: {
  initial: Identity;
  children: React.ReactNode;
}) {
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [handle, setHandle] = useState(initial.handle);
  const [avatarUrl, setAvatarUrl] = useState(initial.avatarUrl);
  const value = useMemo(
    () => ({
      displayName,
      handle,
      avatarUrl,
      setDisplayName,
      setHandle,
      setAvatarUrl,
    }),
    [displayName, handle, avatarUrl],
  );
  return (
    <IdentityPreviewContext.Provider value={value}>
      {children}
    </IdentityPreviewContext.Provider>
  );
}

export function useIdentityPreview() {
  return useContext(IdentityPreviewContext);
}

// "Você aparece assim": foto (ou iniciais), nome e nome de usuário como saem no perfil.
export function IdentityPreviewCard({ label }: { label: string }) {
  const preview = useIdentityPreview();
  if (!preview) return null;
  const handle = preview.handle.trim().toLowerCase();
  const name = preview.displayName.trim() || (handle ? `@${handle}` : "");
  return (
    <Card
      render={<section />}
      variant="raised"
      padding="lg"
      aria-label={label}
      className="flex items-center gap-4"
    >
      <UserAvatar
        size="lg"
        avatarUrl={preview.avatarUrl}
        displayName={preview.displayName}
        handle={handle}
        className="size-14"
        fallbackClassName="text-base font-semibold"
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-semibold break-words">{name || "…"}</p>
        <p className="text-sm text-muted-foreground break-words">
          {handle ? `@${handle}` : "@…"}
        </p>
      </div>
    </Card>
  );
}
