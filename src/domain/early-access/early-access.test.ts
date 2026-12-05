import { describe, expect, it } from "vitest";
import {
  createFeature,
  createInviteCode,
  decideRequest,
  deactivateInviteCode,
  grantAccess,
  isFeatureEnabled,
  listFeatures,
  listMembers,
  redeemInviteCode,
  requestAccess,
  revokeAccess,
  setFeatureState,
} from "./early-access";
import { createFakeEarlyAccess } from "./test-fakes";

const ADMIN = "11111111-1111-4111-8111-111111111111";
const PESSOA = "22222222-2222-4222-8222-222222222222";
const OUTRA = "33333333-3333-4333-8333-333333333333";

function mundo(currentUserId: string) {
  return createFakeEarlyAccess({
    currentUserId,
    admins: [ADMIN],
    handles: { pessoa: PESSOA },
    emails: { "pessoa@exemplo.test": PESSOA },
  });
}

describe("isFeatureEnabled", () => {
  it("é desligada por padrão: sem linha, chave inválida e visitante dão false", async () => {
    const { deps } = mundo(PESSOA);
    expect(await isFeatureEnabled(deps, { id: PESSOA }, "nova")).toBe(false);
    expect(await isFeatureEnabled(deps, { id: PESSOA }, "Chave Inválida")).toBe(
      false,
    );
    expect(await isFeatureEnabled(deps, null, "nova")).toBe(false);
  });

  it("acesso antecipado vale só para o programa; todos vale para qualquer pessoa", async () => {
    const adm = mundo(ADMIN);
    await createFeature(adm.deps, { key: "nova", name: "Nova" });
    await setFeatureState(adm.deps, { key: "nova", state: "early_access" });
    expect(await isFeatureEnabled(adm.deps, { id: ADMIN }, "nova")).toBe(false);
    adm.state.members.add(ADMIN);
    expect(await isFeatureEnabled(adm.deps, { id: ADMIN }, "nova")).toBe(true);
    adm.state.members.delete(ADMIN);
    await setFeatureState(adm.deps, { key: "nova", state: "all" });
    expect(await isFeatureEnabled(adm.deps, { id: ADMIN }, "nova")).toBe(true);
  });
});

describe("funções de quem administra", () => {
  it("pessoa comum recebe FORBIDDEN em tudo", async () => {
    const { deps } = mundo(PESSOA);
    const chamadas = [
      listFeatures(deps),
      createFeature(deps, { key: "nova", name: "Nova" }),
      setFeatureState(deps, { key: "nova", state: "all" }),
      grantAccess(deps, { id: PESSOA }, { handle: "pessoa" }),
      revokeAccess(deps, { userId: OUTRA }),
      decideRequest(
        deps,
        { id: PESSOA },
        { userId: OUTRA, decision: "approved" },
      ),
      createInviteCode(deps, { id: PESSOA }, { maxUses: 1 }),
      deactivateInviteCode(deps, { codeId: OUTRA }),
    ];
    for (const r of await Promise.all(chamadas)) {
      expect(r).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    }
  });

  it("libera por handle e por e-mail (sem revelar se o e-mail existe) e revoga", async () => {
    const { deps, state } = mundo(ADMIN);
    expect(
      await grantAccess(deps, { id: ADMIN }, { handle: "pessoa" }),
    ).toMatchObject({ ok: true });
    expect(state.members.has(PESSOA)).toBe(true);
    await revokeAccess(deps, { userId: PESSOA });
    expect(state.members.has(PESSOA)).toBe(false);
    expect(
      await grantAccess(
        deps,
        { id: ADMIN },
        { email: " PESSOA@exemplo.test " },
      ),
    ).toMatchObject({ ok: true });
    expect(state.members.has(PESSOA)).toBe(true);
    expect(
      await grantAccess(deps, { id: ADMIN }, { email: "ninguem@exemplo.test" }),
    ).toMatchObject({ ok: true });
    expect(
      await grantAccess(deps, { id: ADMIN }, { handle: "naoexiste" }),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(await grantAccess(deps, { id: ADMIN }, { x: 1 })).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
  });

  it("não cria funcionalidade com chave repetida nem estado inválido", async () => {
    const { deps } = mundo(ADMIN);
    await createFeature(deps, { key: "nova", name: "Nova" });
    expect(
      await createFeature(deps, { key: "nova", name: "Outra" }),
    ).toMatchObject({
      ok: false,
      error: { code: "ALREADY_EXISTS" },
    });
    expect(
      await setFeatureState(deps, { key: "nova", state: "ligada" }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
    expect(
      await setFeatureState(deps, { key: "outra", state: "all" }),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });
});

describe("pedido de acesso", () => {
  it("a pessoa pede uma vez; repetir devolve o estado; admin aprova e recusa", async () => {
    const pessoa = mundo(PESSOA);
    expect(await requestAccess(pessoa.deps, { id: PESSOA })).toEqual({
      ok: true,
      value: { status: "pending" },
    });
    expect(await requestAccess(pessoa.deps, { id: PESSOA })).toEqual({
      ok: true,
      value: { status: "pending" },
    });
    const adm = createFakeEarlyAccess({
      currentUserId: ADMIN,
      admins: [ADMIN],
    });
    adm.state.requests.set(PESSOA, "pending");
    adm.state.requests.set(OUTRA, "pending");
    expect(
      await decideRequest(
        adm.deps,
        { id: ADMIN },
        { userId: PESSOA, decision: "approved" },
      ),
    ).toMatchObject({ ok: true });
    expect(adm.state.members.has(PESSOA)).toBe(true);
    expect(
      await decideRequest(
        adm.deps,
        { id: ADMIN },
        { userId: OUTRA, decision: "denied" },
      ),
    ).toMatchObject({ ok: true });
    expect(adm.state.members.has(OUTRA)).toBe(false);
    expect(
      await decideRequest(
        adm.deps,
        { id: ADMIN },
        { userId: OUTRA, decision: "approved" },
      ),
    ).toMatchObject({ ok: false, error: { code: "ALREADY_DECIDED" } });
  });

  it("quem já está no programa não cria pedido", async () => {
    const { deps, state } = mundo(PESSOA);
    state.members.add(PESSOA);
    expect(await requestAccess(deps, { id: PESSOA })).toEqual({
      ok: true,
      value: { status: "approved" },
    });
    expect(state.requests.has(PESSOA)).toBe(false);
  });

  it("admin não decide o próprio pedido", async () => {
    const { deps } = mundo(ADMIN);
    expect(
      await decideRequest(
        deps,
        { id: ADMIN },
        { userId: ADMIN, decision: "approved" },
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "CANNOT_DECIDE_OWN_REQUEST" },
    });
  });
});

describe("código de convite", () => {
  it("resgata, aceita minúsculas e hífens e dá a mesma resposta para código ruim", async () => {
    const adm = mundo(ADMIN);
    const criado = await createInviteCode(
      adm.deps,
      { id: ADMIN },
      { maxUses: 1 },
    );
    if (!criado.ok) throw new Error("falhou");
    const texto = criado.value.code.toLowerCase().replace(/(.{4})/g, "$1-");

    const pessoa = createFakeEarlyAccess({ currentUserId: PESSOA });
    pessoa.state.codes.push(...adm.state.codes);
    expect(
      await redeemInviteCode(pessoa.deps, { code: "curto" }),
    ).toMatchObject({
      ok: false,
      error: { code: "INVALID_CODE" },
    });
    expect(
      await redeemInviteCode(pessoa.deps, { code: "ZZZZZZZZZZZZ" }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_CODE" } });
    expect(await redeemInviteCode(pessoa.deps, { code: texto })).toMatchObject({
      ok: true,
    });
    expect(pessoa.state.members.has(PESSOA)).toBe(true);

    const outra = createFakeEarlyAccess({ currentUserId: OUTRA });
    outra.state.codes.push(...pessoa.state.codes);
    expect(await redeemInviteCode(outra.deps, { code: texto })).toMatchObject({
      ok: false,
      error: { code: "INVALID_CODE" },
    });
  });

  it("código desativado não resgata e acima do limite dá RATE_LIMITED", async () => {
    const adm = mundo(ADMIN);
    const criado = await createInviteCode(
      adm.deps,
      { id: ADMIN },
      { maxUses: 2 },
    );
    if (!criado.ok) throw new Error("falhou");
    await deactivateInviteCode(adm.deps, { codeId: criado.value.id });
    const pessoa = createFakeEarlyAccess({ currentUserId: PESSOA });
    pessoa.state.codes.push(...adm.state.codes);
    expect(
      await redeemInviteCode(pessoa.deps, { code: criado.value.code }),
    ).toMatchObject({ ok: false, error: { code: "INVALID_CODE" } });
    pessoa.state.setMaxAttempts(1);
    expect(
      await redeemInviteCode(pessoa.deps, { code: criado.value.code }),
    ).toMatchObject({ ok: false, error: { code: "RATE_LIMITED" } });
  });

  it("validade e limite de usos inválidos são recusados na criação", async () => {
    const { deps } = mundo(ADMIN);
    for (const input of [
      { maxUses: 0 },
      { maxUses: 5000 },
      { maxUses: 1, expiresAt: "ontem" },
      { maxUses: 1, expiresAt: "2020-01-01T00:00:00Z" },
    ]) {
      expect(await createInviteCode(deps, { id: ADMIN }, input)).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT" },
      });
    }
  });
});

describe("listMembers", () => {
  it("só quem administra lista; a lista inclui quem foi liberado", async () => {
    const comum = mundo(PESSOA);
    const negado = await listMembers(comum.deps);
    expect(negado.ok).toBe(false);
    const adm = mundo(ADMIN);
    adm.state.members.add(PESSOA);
    const r = await listMembers(adm.deps);
    expect(r.ok && r.value.members.map((m) => m.userId)).toEqual([PESSOA]);
  });
});
