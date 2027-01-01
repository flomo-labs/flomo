"use client";

import { SegmentedControl } from "@/components/segmented-control";

export type FollowingSection = "queue" | "soon";

// Seções de Seguintes: "Para assistir" (a fila) e "Em breve" (lançamentos).
export function FollowingSections({
  value,
  onChange,
  labels,
}: {
  value: FollowingSection;
  onChange: (value: FollowingSection) => void;
  labels: { sections: string; queue: string; soon: string };
}) {
  return (
    <SegmentedControl
      fill
      value={value}
      onChange={onChange}
      ariaLabel={labels.sections}
      options={[
        { value: "queue", label: labels.queue },
        { value: "soon", label: labels.soon },
      ]}
    />
  );
}
