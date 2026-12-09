import { describe, expect, it } from "vitest";
import { getActivityPrivacy, saveActivityPrivacy } from "./activity-privacy";
import { createFakePrivacy } from "./test-fakes";

const user = { id: "00000000-0000-4000-8000-000000000001" };
const TODAY = "2026-12-09";
const ALL_ON = { watched: true, ratings: true, likes: true, comments: true };

describe("getActivityPrivacy", () => {
  it("sem linha: tudo desligado e sem data", async () => {
    const fake = createFakePrivacy();
    const r = await getActivityPrivacy(fake.deps, user as never, TODAY);
    expect(r.birthDate).toBeNull();
    expect(Object.values(r.sharing).every((v) => v === false)).toBe(true);
  });
});

describe("saveActivityPrivacy", () => {
  it("adulto com tudo ligado grava nulo (padrão)", async () => {
    const fake = createFakePrivacy();
    const r = await saveActivityPrivacy(
      fake.deps,
      user as never,
      { birthDate: "1990-05-01", ...ALL_ON },
      TODAY,
    );
    expect(r.ok).toBe(true);
    expect(fake.row).toEqual({
      birthDate: "1990-05-01",
      watched: null,
      ratings: null,
      likes: null,
      comments: null,
    });
  });

  it("adulto que desliga curtidas grava falso só nelas", async () => {
    const fake = createFakePrivacy();
    await saveActivityPrivacy(
      fake.deps,
      user as never,
      { birthDate: "1990-05-01", ...ALL_ON, likes: false },
      TODAY,
    );
    expect(fake.row).toMatchObject({ likes: false, watched: null });
  });

  it("sem data (ou menor) com tudo desligado grava nulo; ligar grava verdadeiro", async () => {
    const fake = createFakePrivacy();
    const off = {
      watched: false,
      ratings: false,
      likes: false,
      comments: false,
    };
    await saveActivityPrivacy(
      fake.deps,
      user as never,
      { birthDate: "", ...off, watched: true },
      TODAY,
    );
    expect(fake.row).toEqual({
      birthDate: null,
      watched: true,
      ratings: null,
      likes: null,
      comments: null,
    });
  });

  it("recusa data futura e data inválida", async () => {
    const fake = createFakePrivacy();
    for (const [birthDate, code] of [
      ["2027-01-01", "BIRTH_DATE_IN_FUTURE"],
      ["31/12/1990", "INVALID_INPUT"],
      ["1800-01-01", "INVALID_INPUT"],
    ] as const) {
      const r = await saveActivityPrivacy(
        fake.deps,
        user as never,
        { birthDate, ...ALL_ON },
        TODAY,
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.code).toBe(code);
    }
    expect(fake.row).toBeNull();
  });
});
