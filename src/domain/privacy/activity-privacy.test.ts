import { describe, expect, it } from "vitest";
import {
  getActivityPrivacy,
  saveBirthDate,
  setActivityShare,
} from "./activity-privacy";
import { createFakePrivacy } from "./test-fakes";

const user = { id: "00000000-0000-4000-8000-000000000001" };
const TODAY = "2026-12-09";

describe("getActivityPrivacy", () => {
  it("sem linha: tudo desligado e sem data", async () => {
    const fake = createFakePrivacy();
    const r = await getActivityPrivacy(fake.deps, user as never, TODAY);
    expect(r.birthDate).toBeNull();
    expect(Object.values(r.sharing).every((v) => v === false)).toBe(true);
  });
});

describe("saveBirthDate", () => {
  it("grava a data e o padrão de adulto passa a valer", async () => {
    const fake = createFakePrivacy();
    const r = await saveBirthDate(
      fake.deps,
      user as never,
      { birthDate: "1990-05-01" },
      TODAY,
    );
    expect(r.ok && r.value.sharing.watched).toBe(true);
    expect(fake.row?.watched).toBeNull();
  });

  it("apagar a data volta o padrão para desligado, sem mexer no que foi escolhido", async () => {
    const fake = createFakePrivacy({
      birthDate: "1990-05-01",
      watched: null,
      ratings: false,
      likes: null,
      comments: null,
    });
    const r = await saveBirthDate(
      fake.deps,
      user as never,
      { birthDate: "" },
      TODAY,
    );
    expect(r.ok && r.value.birthDate).toBeNull();
    expect(r.ok && r.value.sharing).toEqual({
      watched: false,
      ratings: false,
      likes: false,
      comments: false,
    });
  });

  it("recusa data futura, inválida e antiga demais", async () => {
    const fake = createFakePrivacy();
    for (const [birthDate, code] of [
      ["2027-01-01", "BIRTH_DATE_IN_FUTURE"],
      ["31/12/1990", "INVALID_INPUT"],
      ["1800-01-01", "INVALID_INPUT"],
    ] as const) {
      const r = await saveBirthDate(
        fake.deps,
        user as never,
        { birthDate },
        TODAY,
      );
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.code).toBe(code);
    }
    expect(fake.row).toBeNull();
  });
});

describe("setActivityShare", () => {
  it("adulto desligando grava falso; religando volta a nulo (padrão)", async () => {
    const fake = createFakePrivacy({
      birthDate: "1990-05-01",
      watched: null,
      ratings: null,
      likes: null,
      comments: null,
    });
    const off = await setActivityShare(
      fake.deps,
      user as never,
      { key: "likes", value: false },
      TODAY,
    );
    expect(off.ok && off.value.sharing.likes).toBe(false);
    expect(fake.row?.likes).toBe(false);
    await setActivityShare(
      fake.deps,
      user as never,
      { key: "likes", value: true },
      TODAY,
    );
    expect(fake.row?.likes).toBeNull();
  });

  it("sem data, ligar grava verdadeiro", async () => {
    const fake = createFakePrivacy();
    const r = await setActivityShare(
      fake.deps,
      user as never,
      { key: "watched", value: true },
      TODAY,
    );
    expect(r.ok && r.value.sharing).toEqual({
      watched: true,
      ratings: false,
      likes: false,
      comments: false,
    });
    expect(fake.row?.watched).toBe(true);
  });

  it("recusa tipo desconhecido", async () => {
    const fake = createFakePrivacy();
    const r = await setActivityShare(
      fake.deps,
      user as never,
      { key: "tudo", value: true },
      TODAY,
    );
    expect(r.ok).toBe(false);
    expect(fake.row).toBeNull();
  });
});
