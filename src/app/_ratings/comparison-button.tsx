"use client";

import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";

// Botão que abre o Tira-teima. O ícone vai sempre com o nome.
export function ComparisonButton({
  label,
  className,
  onClick,
}: {
  label: string;
  className?: string;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className={className}
      onClick={onClick}
    >
      <Icon name="compare" className="size-4.5 text-accent-text" />
      {label}
    </Button>
  );
}
