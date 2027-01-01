import { LoadingRegion } from "@/components/loading/loading-region";
import { RouteProgress } from "@/components/loading/route-progress";
import { SettingsSkeleton } from "@/components/loading/settings-skeleton";

// Fallback de navegação entre grupos de Configurações: só o conteúdo, a
// moldura (Voltar, título e grupos) continua na tela.
export default function SettingsLoading() {
  return (
    <>
      <RouteProgress />
      <LoadingRegion>
        <SettingsSkeleton />
      </LoadingRegion>
    </>
  );
}
