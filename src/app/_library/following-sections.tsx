"use client";

import { SegmentedControl } from "@/components/segmented-control";

export type FollowingSection = "queue" | "soon";

// Seções de Seguintes: "Para assistir" e "Em breve". Sem a chave `calendario`,
// "Em breve" fica desabilitada, com a dica do motivo.
export function FollowingSections({
  value,
  onChange,
  soonEnabled,
  labels,
}: {
  value: FollowingSection;
  onChange: (value: FollowingSection) => void;
  soonEnabled: boolean;
  labels: { sections: string; queue: string; soon: string; soonHint: string };
}) {
  return (
    <SegmentedControl
      value={value}
      onChange={onChange}
      ariaLabel={labels.sections}
      options={[
        { value: "queue", label: labels.queue },
        {
          value: "soon",
          label: labels.soon,
          disabled: !soonEnabled,
          hint: soonEnabled ? undefined : labels.soonHint,
        },
      ]}
    />
  );
}
