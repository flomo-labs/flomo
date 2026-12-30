"use client";

import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Escolha da funcionalidade em /admin/feedback; a escolha fica na URL.
export function FeatureSelect({
  features,
  value,
}: {
  features: { key: string; name: string }[];
  value: string;
}) {
  const router = useRouter();
  return (
    <Select
      items={features.map((f) => ({ value: f.key, label: f.name }))}
      value={value}
      onValueChange={(key) => {
        if (key) router.replace(`/admin/feedback?funcionalidade=${key}`);
      }}
    >
      <SelectTrigger aria-label="Funcionalidade" className="w-fit">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {features.map((f) => (
          <SelectItem key={f.key} value={f.key}>
            {f.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
