"use client";

import { useRouter, useSelectedLayoutSegment } from "next/navigation";
import { SegmentedControl } from "@/components/segmented-control";

// Abas Seguidores e Seguindo (#1229): cada uma é um endereço. A troca
// substitui a entrada do histórico, para Voltar levar ao perfil.
export function FollowTabs({
  basePath,
  label,
  followers,
  following,
}: {
  basePath: string;
  label: string;
  // Já com a contagem ("6 seguidores").
  followers: string;
  following: string;
}) {
  const router = useRouter();
  const segment = useSelectedLayoutSegment();
  // No computador as abas não ocupam a largura toda, como nas outras telas.
  return (
    <div className="md:max-w-sm">
      <SegmentedControl
        fill
        ariaLabel={label}
        value={segment === "seguindo" ? "seguindo" : "seguidores"}
        onChange={(next) =>
          router.replace(`${basePath}/${next}`, { scroll: false })
        }
        options={[
          { value: "seguidores", label: followers },
          { value: "seguindo", label: following },
        ]}
      />
    </div>
  );
}
