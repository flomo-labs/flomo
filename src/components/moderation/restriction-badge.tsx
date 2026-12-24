import { Badge } from "@/components/ui/badge";
import type { MyRestriction } from "@/domain/moderation/ports";
import { fill, formatDate, type AccountLabels } from "./labels";

// Restrição em vigor de uma conta (#964), sempre em texto (não só por cor).
export function RestrictionBadge({
  restriction,
  labels,
}: {
  restriction: MyRestriction;
  labels: AccountLabels;
}) {
  if (!restriction) {
    return (
      <span className="text-sm text-muted-foreground">
        {labels.noRestriction}
      </span>
    );
  }
  if (restriction.kind === "banned") {
    return <Badge variant="destructive">{labels.banned}</Badge>;
  }
  return (
    <Badge variant="outline">
      {restriction.endsAt
        ? fill(labels.suspendedUntil, {
            date: formatDate(restriction.endsAt),
          })
        : null}
    </Badge>
  );
}
