"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { AvatarCropDialog } from "@/components/profile/avatar-crop-dialog";
import { UserAvatar } from "@/components/profile/user-avatar";
import { toastActionError } from "@/components/moderation/restriction-feedback";
import { Button } from "@/components/ui/button";
import { removeOwnAvatar, uploadAvatar } from "./actions";
import type { AvatarEditorLabels } from "./form-labels";
import { useIdentityPreview } from "./identity-preview";

// Foto de perfil nas configurações: escolher, recortar, enviar, trocar e
// remover. Fala com as Server Actions `uploadAvatar` e `removeOwnAvatar` e
// atualiza o cartão "Você aparece assim" na hora.
export function AvatarEditor({ labels }: { labels: AvatarEditorLabels }) {
  const router = useRouter();
  const preview = useIdentityPreview();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [pending, startTransition] = useTransition();
  if (!preview) return null;
  const { avatarUrl, displayName, handle } = preview;

  function send(photo: Blob) {
    const form = new FormData();
    form.set("photo", photo, "foto.jpg");
    startTransition(async () => {
      try {
        const result = await uploadAvatar(form);
        if (result.error) {
          toastActionError(result.error, labels.failed, router);
          return;
        }
        preview?.setAvatarUrl(result.avatarUrl ?? null);
        setFile(null);
        toast.success(labels.saved);
        router.refresh();
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  function remove() {
    startTransition(async () => {
      try {
        const result = await removeOwnAvatar();
        if (result.error) {
          toast.error(result.error.message || labels.failed);
          return;
        }
        preview?.setAvatarUrl(null);
        toast.success(labels.removed);
        router.refresh();
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-base font-semibold">{labels.title}</h3>
      <div className="flex items-center gap-4">
        <UserAvatar
          size="lg"
          avatarUrl={avatarUrl}
          displayName={displayName}
          handle={handle}
          className="size-20"
          fallbackClassName="text-xl"
        />
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-muted-foreground">{labels.help}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={pending}
              onClick={() => input.current?.click()}
            >
              {avatarUrl ? labels.change : labels.choose}
            </Button>
            {avatarUrl ? (
              <Button
                type="button"
                variant="destructive"
                size="lg"
                disabled={pending}
                onClick={remove}
              >
                {labels.remove}
              </Button>
            ) : null}
          </div>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          setFile(event.target.files?.[0] ?? null);
          // Permite escolher o mesmo arquivo de novo depois de cancelar.
          event.target.value = "";
        }}
      />
      <AvatarCropDialog
        file={file}
        labels={labels.crop}
        busy={pending}
        onCancel={() => setFile(null)}
        onConfirm={send}
      />
    </div>
  );
}
