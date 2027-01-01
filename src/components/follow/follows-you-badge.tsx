import { Badge } from "@/components/ui/badge";

// Selo "Segue você", na linha de pessoa e no cartão do perfil.
export function FollowsYouBadge({ label }: { label: string }) {
  return (
    <Badge className="w-fit bg-accent-text/12 font-semibold text-accent-text">
      {label}
    </Badge>
  );
}
