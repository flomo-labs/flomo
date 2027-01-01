"use client";

import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ClearedHistory, SignInMethod } from "@/domain/account/ports";
import { clearOwnHistory, type ClearHistoryState } from "./actions";
import { ReauthPanel } from "./reauth-panel";

// O que sai e o que fica: a lista que o diálogo mostra na hora de apagar
// (#878). Espelha a regra em docs/regras-de-negocio.md; mudou lá, muda aqui.
const REMOVED = [
  "Todos os títulos da sua biblioteca, com a situação de cada um",
  "O histórico de assistido e o progresso por episódio",
  "Suas notas",
  "As respostas do Tira-teima",
  "Suas reações",
  "Seus personagens favoritos",
  "Suas importações, incluindo o desfazer delas",
];
const KEPT = [
  "Quem segue você e quem você segue",
  "Suas preferências (privacidade, notificações, Descobrir, idioma, país e fuso)",
  "Seu perfil: foto, nome, nome de usuário e links",
  "Suas curtidas e seus comentários",
  "Seus bloqueios",
  "Dados de moderação ligados à sua conta",
  "Suas notificações",
  "Suas pesquisas recentes",
];

const GENERIC_ERROR =
  "Não conseguimos confirmar se o histórico foi apagado. Feche, confira sua biblioteca e tente de novo se precisar.";

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

function summary(cleared: ClearedHistory): string[] {
  return [
    count(cleared.titles, "título", "títulos"),
    count(cleared.watched, "registro assistido", "registros assistidos"),
    count(cleared.ratings, "nota", "notas"),
    count(cleared.reactions, "reação", "reações"),
    count(
      cleared.characterVotes,
      "personagem favorito",
      "personagens favoritos",
    ),
    count(cleared.imports, "importação", "importações"),
  ];
}

type Props = {
  methods: SignInMethod[];
  // Volta da nova entrada: abre já pedindo a confirmação.
  defaultOpen?: boolean;
  // Para onde a nova entrada devolve a pessoa.
  returnPath: string;
};

// "Apagar meu histórico" (#878): confirmação que detalha o que sai e o que
// fica, sem volta. Cancelar recebe o foco ao abrir (HIG). Entrada antiga
// (REAUTH_REQUIRED) pede nova entrada, como na exclusão da conta.
export function ClearHistoryDialog({
  methods,
  defaultOpen = false,
  returnPath,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [state, setState] = useState<ClearHistoryState>({});
  // Vale também na nova entrada, onde a transição é a do ReauthPanel.
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const needsReauth = state.error?.code === "REAUTH_REQUIRED";
  // A tela das listas é larga; a nova entrada precisa de md para os dois
  // botões do rodapé; o resultado cabe na largura padrão.
  const wide = !state.cleared && !needsReauth;

  function onOpenChange(next: boolean) {
    // Não fecha no meio da operação.
    if (pending || busy) return;
    setOpen(next);
    if (!next) {
      setState({});
      setFailure(null);
    }
  }

  // A ação não trata falha do banco: uma exceção vira mensagem na tela.
  async function run() {
    setBusy(true);
    try {
      setFailure(null);
      setState(await clearOwnHistory());
    } catch {
      setState({});
      setFailure(GENERIC_ERROR);
    } finally {
      setBusy(false);
    }
  }

  function confirm() {
    startTransition(run);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger render={<Button variant="destructive" />}>
        Apagar meu histórico
      </DialogTrigger>
      <DialogContent
        initialFocus={cancelRef}
        className={
          wide ? "sm:max-w-2xl!" : needsReauth ? "sm:max-w-md!" : undefined
        }
      >
        {state.cleared ? (
          <>
            <DialogHeader>
              <DialogTitle>Histórico apagado</DialogTitle>
            </DialogHeader>
            <DialogBody>
              <DialogDescription>
                Saíram da sua conta: {summary(state.cleared).join(", ")}.
              </DialogDescription>
            </DialogBody>
            <DialogFooter>
              <Button onClick={() => onOpenChange(false)}>Fechar</Button>
            </DialogFooter>
          </>
        ) : needsReauth ? (
          <ReauthPanel
            methods={methods}
            subject="apagar o histórico"
            fieldId="senha-apagar-historico"
            returnPath={returnPath}
            onReauthenticated={run}
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Apagar seu histórico?</DialogTitle>
            </DialogHeader>
            <DialogBody>
              <DialogDescription>
                Isso não tem volta. Sua conta continua, mas tudo o que você
                registrou sai.
              </DialogDescription>
              {/* Duas colunas de sm para cima: cabe sem rolagem. */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <h3 className="text-sm font-semibold">Será apagado</h3>
                  <ul className="list-disc pl-5 text-muted-foreground">
                    {REMOVED.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="text-sm font-semibold">Continua</h3>
                  <ul className="list-disc pl-5 text-muted-foreground">
                    {KEPT.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
              {state.error || failure ? (
                <p role="alert" className="text-sm text-destructive">
                  {state.error?.message ?? failure}
                </p>
              ) : null}
            </DialogBody>
            <DialogFooter layout="confirm">
              <Button
                ref={cancelRef}
                variant="outline"
                className="rounded-full"
                disabled={pending}
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                disabled={pending}
                onClick={confirm}
              >
                {pending ? "Apagando…" : "Apagar meu histórico"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
