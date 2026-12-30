// Quando o cartão de feedback aparece neste navegador (#646): "Agora não" faz
// ele voltar uma única vez, 7 dias depois, e "Não perguntar mais" encerra. Quem
// respondeu é o banco que sabe.

export type PromptMemory = {
  snoozes: number;
  until: number;
  closed: boolean;
};

export const NEVER_ASKED: PromptMemory = {
  snoozes: 0,
  until: 0,
  closed: false,
};
export const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

export function canAsk(memory: PromptMemory, now: number): boolean {
  if (memory.closed || memory.snoozes > 1) return false;
  return memory.snoozes === 0 || now >= memory.until;
}

export function snooze(memory: PromptMemory, now: number): PromptMemory {
  const snoozes = memory.snoozes + 1;
  return { snoozes, until: now + SNOOZE_MS, closed: snoozes > 1 };
}

export function parseMemory(raw: string | null): PromptMemory {
  if (!raw) return NEVER_ASKED;
  try {
    const value = JSON.parse(raw) as Partial<PromptMemory>;
    return {
      snoozes: Number(value.snoozes) || 0,
      until: Number(value.until) || 0,
      closed: value.closed === true,
    };
  } catch {
    return NEVER_ASKED;
  }
}
