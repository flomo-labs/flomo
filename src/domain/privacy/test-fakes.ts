import type { ActivityPrivacy } from "@/contracts/activity-privacy";
import type { ActivityPrivacyDeps } from "./ports";

export function createFakePrivacy(initial: ActivityPrivacy | null = null) {
  let row = initial;
  const deps: ActivityPrivacyDeps = {
    privacy: {
      async find() {
        return row;
      },
      async save(_id, privacy) {
        row = privacy;
      },
    },
  };
  return {
    deps,
    get row() {
      return row;
    },
  };
}
