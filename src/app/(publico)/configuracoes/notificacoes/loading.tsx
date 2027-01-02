import { ListSkeleton } from "@/components/loading/list-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { RouteProgress } from "@/components/loading/route-progress";
import { SegmentedSkeleton } from "@/components/loading/segmented-skeleton";

// Notificações não tem o formato de cartões dos outros grupos.
export default function NotificationSettingsLoading() {
  return (
    <>
      <RouteProgress />
      <LoadingRegion className="flex flex-col gap-4">
        <SegmentedSkeleton />
        <ListSkeleton />
      </LoadingRegion>
    </>
  );
}
