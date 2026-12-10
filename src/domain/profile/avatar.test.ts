import { describe, expect, it } from "vitest";
import { AVATAR_MAX_INPUT_BYTES, changeAvatar, removeAvatar } from "./avatar";
import type {
  AvatarProcessor,
  AvatarStorage,
  ProfileRepository,
} from "./ports";

const USER = { id: "u1" };

function setup(
  options: { found?: boolean; processed?: Uint8Array | null } = {},
) {
  const calls: string[] = [];
  const found = options.found ?? true;
  const processed =
    options.processed === undefined
      ? new Uint8Array([1, 2])
      : options.processed;
  const profiles = {
    async setAvatarUrl(_id, url) {
      calls.push(`set:${url}`);
      return found ? "updated" : "not_found";
    },
  } as ProfileRepository;
  const avatars: AvatarStorage = {
    async put(userId) {
      calls.push(`put:${userId}`);
      return { url: "https://x/avatars/u1/novo.webp" };
    },
    async removeAll(userId, except) {
      calls.push(`remove:${userId}:${except ?? "tudo"}`);
    },
  };
  const processor: AvatarProcessor = {
    async process() {
      calls.push("process");
      return processed;
    },
  };
  return { deps: { profiles, avatars, processor }, calls };
}

describe("changeAvatar", () => {
  it("processa, guarda, aponta o perfil e só depois apaga as antigas", async () => {
    const { deps, calls } = setup();
    const r = await changeAvatar(deps, USER, { bytes: new Uint8Array(10) });
    expect(r).toEqual({
      ok: true,
      value: { avatarUrl: "https://x/avatars/u1/novo.webp" },
    });
    expect(calls).toEqual([
      "process",
      "put:u1",
      "set:https://x/avatars/u1/novo.webp",
      "remove:u1:https://x/avatars/u1/novo.webp",
    ]);
  });

  it("sem arquivo ou vazio: FILE_REQUIRED", async () => {
    const { deps } = setup();
    for (const file of [null, { bytes: new Uint8Array(0) }]) {
      const r = await changeAvatar(deps, USER, file);
      expect(r.ok === false && r.error.code).toBe("FILE_REQUIRED");
    }
  });

  it("arquivo acima do limite: FILE_TOO_LARGE, sem processar", async () => {
    const { deps, calls } = setup();
    const r = await changeAvatar(deps, USER, {
      bytes: new Uint8Array(AVATAR_MAX_INPUT_BYTES + 1),
    });
    expect(r.ok === false && r.error.code).toBe("FILE_TOO_LARGE");
    expect(calls).toEqual([]);
  });

  it("não é imagem aceita: INVALID_IMAGE, nada é gravado", async () => {
    const { deps, calls } = setup({ processed: null });
    const r = await changeAvatar(deps, USER, { bytes: new Uint8Array(10) });
    expect(r.ok === false && r.error.code).toBe("INVALID_IMAGE");
    expect(calls).toEqual(["process"]);
  });

  it("perfil inexistente: apaga o que subiu e devolve PROFILE_NOT_FOUND", async () => {
    const { deps, calls } = setup({ found: false });
    const r = await changeAvatar(deps, USER, { bytes: new Uint8Array(10) });
    expect(r.ok === false && r.error.code).toBe("PROFILE_NOT_FOUND");
    expect(calls.at(-1)).toBe("remove:u1:tudo");
  });
});

describe("removeAvatar", () => {
  it("limpa o perfil e apaga todos os arquivos", async () => {
    const { deps, calls } = setup();
    expect(await removeAvatar(deps, USER)).toEqual({ ok: true, value: null });
    expect(calls).toEqual(["set:null", "remove:u1:tudo"]);
  });

  it("perfil inexistente: PROFILE_NOT_FOUND", async () => {
    const { deps } = setup({ found: false });
    const r = await removeAvatar(deps, USER);
    expect(r.ok === false && r.error.code).toBe("PROFILE_NOT_FOUND");
  });
});
