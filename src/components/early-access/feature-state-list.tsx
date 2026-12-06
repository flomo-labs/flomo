"use client";

import { toast } from "sonner";
import { setFeatureState } from "@/app/_early-access/actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FEATURE_STATES, type FeatureState } from "@/contracts/early-access";
import { fill, type AdminLabels } from "./labels";
import { useEarlyAccessAction } from "./use-early-access-action";

export type FeatureItem = {
  key: string;
  name: string;
  description: string | null;
  state: FeatureState;
};

// Uma linha por funcionalidade com o interruptor de três posições (desligada,
// acesso antecipado, para todos). Vale na próxima requisição, sem deploy.
export function FeatureStateList({
  features,
  labels,
}: {
  features: FeatureItem[];
  labels: AdminLabels;
}) {
  const { pending, run } = useEarlyAccessAction(labels.failed);
  const stateLabel: Record<FeatureState, string> = {
    off: labels.stateOff,
    early_access: labels.stateEarlyAccess,
    all: labels.stateAll,
  };

  if (features.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">{labels.featuresEmpty}</p>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {features.map((feature) => (
        <li
          key={feature.key}
          className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-surface shadow-card p-3"
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-medium break-words">{feature.name}</span>
            {feature.description ? (
              <span className="text-sm text-muted-foreground break-words">
                {feature.description}
              </span>
            ) : null}
          </span>
          <Select
            value={feature.state}
            disabled={pending}
            onValueChange={(next) =>
              run(
                () => setFeatureState({ key: feature.key, state: next }),
                () =>
                  toast.success(
                    fill(labels.stateChanged, { name: feature.name }),
                  ),
              )
            }
          >
            <SelectTrigger
              aria-label={fill(labels.stateAria, { name: feature.name })}
            >
              <SelectValue>{stateLabel[feature.state]}</SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              {FEATURE_STATES.map((state) => (
                <SelectItem key={state} value={state}>
                  {stateLabel[state]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </li>
      ))}
    </ul>
  );
}
