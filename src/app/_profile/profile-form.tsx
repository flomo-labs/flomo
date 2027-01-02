"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  RestrictionLink,
  isRestricted,
} from "@/components/moderation/restriction-feedback";
import { FieldError } from "@/components/ui/field-error";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { BIO_MAX_LENGTH } from "@/contracts/profile";
import { saveProfile } from "./actions";
import type { ProfileFormLabels } from "./form-labels";
import { useIdentityPreview } from "./identity-preview";

type Props = {
  defaults: {
    displayName: string;
    bio: string;
    isPrivate: boolean;
    social: Record<string, string>;
  };
  labels: ProfileFormLabels;
};

// Nome de exibição, bio e perfil privado. Os campos são controlados: o React
// limpa o formulário ao fim da ação, e o interruptor não volta sozinho. Sem
// `maxLength`: o navegador conta unidades UTF-16 (um emoji vale dois) e o
// limite conta caracteres; quem barra é o servidor, e o contador avisa.
// Sucesso vira aviso no canto da tela (toast); erro fica no formulário.
export function ProfileForm({ defaults, labels }: Props) {
  const preview = useIdentityPreview();
  const [state, formAction, pending] = useActionState(saveProfile, {});
  useEffect(() => {
    // Mesmo id: salvar de novo substitui o aviso em vez de empilhar.
    if (state.saved) toast.success(labels.saved, { id: "perfil-salvo" });
  }, [state, labels.saved]);
  const [displayName, setDisplayName] = useState(defaults.displayName);
  const [bio, setBio] = useState(defaults.bio);
  const [isPrivate, setIsPrivate] = useState(defaults.isPrivate);
  const [social, setSocial] = useState(defaults.social);
  // O que está gravado: o botão só habilita quando algo difere disso.
  const [saved, setSaved] = useState(defaults);
  // Depois de salvar, mostra o que ficou gravado (sem os espaços das pontas).
  const [shownState, setShownState] = useState(state);
  if (state !== shownState) {
    setShownState(state);
    if (state.saved && state.submitted) {
      setDisplayName(state.submitted.displayName);
      preview?.setDisplayName(state.submitted.displayName);
      setBio(state.submitted.bio);
      setIsPrivate(state.submitted.isPrivate);
      setSocial(state.submitted.social);
      setSaved(state.submitted);
    }
  }
  // O servidor corta os espaços das pontas: mexer só neles não é mudança.
  const changed =
    displayName.trim() !== saved.displayName ||
    bio.trim() !== saved.bio ||
    isPrivate !== saved.isPrivate ||
    labels.socialNetworks.some(
      ({ key }) => (social[key] ?? "").trim() !== (saved.social[key] ?? ""),
    );
  const bioLength = [...bio].length;
  const errorId = "perfil-erro";

  return (
    <form action={formAction} className="flex w-full flex-col gap-3">
      <h3 className="text-base font-semibold">{labels.displayName}</h3>
      <p id="nome-ajuda" className="text-sm text-muted-foreground">
        {labels.displayNameHint}
      </p>
      <FormField
        id="displayName"
        label={labels.displayName}
        labelHidden
        invalid={Boolean(state.error)}
        describedBy={state.error ? `${errorId} nome-ajuda` : "nome-ajuda"}
      >
        {(control) => (
          <Input
            name="displayName"
            value={displayName}
            onChange={(event) => {
              setDisplayName(event.target.value);
              preview?.setDisplayName(event.target.value);
            }}
            autoComplete="name"
            {...control}
          />
        )}
      </FormField>
      <FormField
        id="bio"
        label={labels.bio}
        invalid={Boolean(state.error)}
        describedBy={state.error ? errorId : undefined}
        hint={labels.bioCounter
          .replace("{count}", String(bioLength))
          .replace("{max}", String(BIO_MAX_LENGTH))}
      >
        {(control) => (
          <Textarea
            name="bio"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            {...control}
          />
        )}
      </FormField>
      <h3 className="text-base font-semibold">{labels.socialTitle}</h3>
      <p id="redes-ajuda" className="text-sm text-muted-foreground">
        {labels.socialHelp}
      </p>
      {labels.socialNetworks.map(({ key, label }) => (
        <FormField
          key={key}
          id={`social_${key}`}
          label={label}
          invalid={Boolean(state.error)}
          describedBy={state.error ? `${errorId} redes-ajuda` : "redes-ajuda"}
        >
          {(control) => (
            <Input
              name={`social_${key}`}
              value={social[key] ?? ""}
              onChange={(event) =>
                setSocial((s) => ({ ...s, [key]: event.target.value }))
              }
              placeholder={labels.socialPlaceholder}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              {...control}
            />
          )}
        </FormField>
      ))}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <Label htmlFor="perfil-privado">{labels.private}</Label>
          <p id="perfil-privado-dica" className="text-xs text-muted-foreground">
            {labels.privateHint}
          </p>
        </div>
        <Switch
          id="perfil-privado"
          name="isPrivate"
          aria-describedby="perfil-privado-dica"
          checked={isPrivate}
          onCheckedChange={setIsPrivate}
        />
      </div>
      <FieldError id={errorId}>
        {state.error ? (
          <>
            {state.error.message}
            {isRestricted(state.error) ? <RestrictionLink /> : null}
          </>
        ) : null}
      </FieldError>
      <Button type="submit" size="lg" disabled={pending || !changed}>
        {pending ? labels.saving : labels.submit}
      </Button>
    </form>
  );
}
