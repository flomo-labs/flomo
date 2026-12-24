import { describe, expect, it, vi } from "vitest";
import { getEmailPreferences, setEmailPreference } from "./preferences";

function repository(
  announcements = true,
  followRequest: boolean | null = null,
) {
  return {
    getAnnouncements: vi.fn(async () => announcements),
    getFollowRequest: vi.fn(async () => followRequest),
    setAnnouncements: vi.fn(async () => {}),
    setFollowRequest: vi.fn(async () => {}),
  };
}

const TODAY = "2026-12-24";

describe("preferências de e-mail", () => {
  it("sem escolha própria, o pedido de seguir acompanha os avisos", async () => {
    const view = await getEmailPreferences(
      { preferences: repository(false) },
      "1990-01-01",
      TODAY,
    );
    expect(view.values).toEqual({
      announcements: false,
      follow_request: false,
    });
  });

  it("a escolha própria vale mais que os avisos", async () => {
    const view = await getEmailPreferences(
      { preferences: repository(false, true) },
      "1990-01-01",
      TODAY,
    );
    expect(view.values.follow_request).toBe(true);
  });

  it("só maior de idade com data informada tem o que desligar", async () => {
    const preferences = repository();
    const none = await getEmailPreferences({ preferences }, null, TODAY);
    expect([none.hasBirthDate, none.eligible]).toEqual([false, false]);
    const minor = await getEmailPreferences(
      { preferences },
      "2015-01-01",
      TODAY,
    );
    expect([minor.hasBirthDate, minor.eligible]).toEqual([true, false]);
  });

  it("grava na preferência certa e recusa o resto", async () => {
    const preferences = repository();
    await setEmailPreference(
      { preferences },
      { key: "announcements", enabled: false },
    );
    expect(preferences.setAnnouncements).toHaveBeenCalledWith(false);
    await setEmailPreference(
      { preferences },
      { key: "follow_request", enabled: true },
    );
    expect(preferences.setFollowRequest).toHaveBeenCalledWith(true);
    const result = await setEmailPreference(
      { preferences },
      { key: "moderation_notice", enabled: false },
    );
    expect(result.ok).toBe(false);
  });
});
