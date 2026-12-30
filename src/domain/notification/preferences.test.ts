import { describe, expect, it } from "vitest";
import type { NotificationPreferences } from "@/contracts/notification";
import {
  getNotificationPreferences,
  setNotificationPreference,
} from "./preferences";

function fake() {
  const prefs: NotificationPreferences = {
    follow_request: true,
    new_follower: true,
    follow_accepted: true,
    comment_like: true,
    idea_status: true,
    import_done: true,
  };
  return {
    prefs,
    deps: {
      notifications: {
        async getPreferences() {
          return { ...prefs };
        },
        async setPreference(type: keyof NotificationPreferences, v: boolean) {
          prefs[type] = v;
        },
      },
    },
  };
}

describe("preferências de notificação", () => {
  it("lê todos ligados por padrão", async () => {
    const { deps } = fake();
    expect(Object.values(await getNotificationPreferences(deps))).toEqual([
      true,
      true,
      true,
      true,
      true,
      true,
    ]);
  });

  it("desliga um tipo opcional", async () => {
    const { deps, prefs } = fake();
    const r = await setNotificationPreference(deps, {
      type: "comment_like",
      enabled: false,
    });
    expect(r.ok).toBe(true);
    expect(prefs.comment_like).toBe(false);
  });

  it("recusa tipo fixo e tipo desconhecido", async () => {
    const { deps, prefs } = fake();
    for (const type of ["moderation_notice", "report_outcome", "x"]) {
      const r = await setNotificationPreference(deps, { type, enabled: false });
      expect(r.ok).toBe(false);
    }
    expect(Object.values(prefs).every(Boolean)).toBe(true);
  });
});
