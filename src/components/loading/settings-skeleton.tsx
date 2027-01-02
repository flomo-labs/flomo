import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

// Esqueleto de um grupo de Configurações: três cartões com título, frase de
// apoio e uma linha, no formato de `SettingsSection`.
export function SettingsSkeleton() {
  return (
    <div aria-hidden className="flex w-full flex-col gap-4">
      {[0, 1, 2].map((n) => (
        <Card key={n} padding="none" className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-3/4" />
          </div>
          <Skeleton className="h-control-lg w-full" />
        </Card>
      ))}
    </div>
  );
}
