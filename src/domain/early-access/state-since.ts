import type { FeatureState } from "@/contracts/early-access";
import type { FeatureStateChange } from "./ports";

// Desde quando a funcionalidade está no estado atual. Para o acesso
// antecipado vale a primeira entrada nele desde a última vez em que ficou
// desligada: uma passagem curta por "para todos" não zera a contagem dos 14
// dias. Desligada ou sem registro dá `null`.
export function stateSince(
  state: FeatureState,
  changes: readonly FeatureStateChange[],
): Date | null {
  if (state === "off") return null;
  if (state === "all") {
    return changes.findLast((c) => c.to === "all")?.at ?? null;
  }
  const lastOff = changes.findLastIndex((c) => c.to === "off");
  return (
    changes.slice(lastOff + 1).find((c) => c.to === "early_access")?.at ?? null
  );
}
