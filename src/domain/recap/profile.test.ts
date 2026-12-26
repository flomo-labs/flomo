import { describe, expect, it } from "vitest";
import { pickProfile, VIEWER_PROFILES, type ViewerProfileId } from "./profile";

const none = Object.fromEntries(
  VIEWER_PROFILES.map((p) => [p.id, 0]),
) as Record<ViewerProfileId, number>;

describe("pickProfile", () => {
  it("sem nenhum mínimo alcançado, não há perfil", () => {
    expect(pickProfile({ ...none, conversa: 29 })).toBeNull();
  });

  it("vale o que mais ultrapassa o próprio mínimo", () => {
    expect(pickProfile({ ...none, maratona: 7, cinema: 0.9 })).toEqual({
      id: "cinema",
      value: 0.9,
    });
  });

  it("empate segue a ordem da lista", () => {
    expect(pickProfile({ ...none, maratona: 6, conversa: 30 })?.id).toBe(
      "maratona",
    );
  });
});
