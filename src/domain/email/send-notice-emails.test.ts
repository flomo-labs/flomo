import { describe, expect, it, vi } from "vitest";
import { sendNoticeEmails } from "./send-notice-emails";
import type {
  NoticeAudience,
  NoticeEmailRepository,
  NoticeRecipient,
  OutgoingEmail,
} from "./ports";

const audience: NoticeAudience = {
  noticeId: "aviso-teste",
  registeredBefore: new Date("2026-12-13T00:00:00Z"),
};

function setup(recipients: NoticeRecipient[], pending = 0) {
  const repository: NoticeEmailRepository = {
    countPending: vi.fn().mockResolvedValue(pending),
    claim: vi.fn().mockResolvedValue(recipients),
    release: vi.fn().mockResolvedValue(undefined),
    optOutOfAnnouncements: vi.fn().mockResolvedValue(true),
  };
  return repository;
}

const build = (r: NoticeRecipient): OutgoingEmail => ({
  to: r.email,
  subject: "Assunto",
  html: "<p>oi</p>",
  text: "oi",
  idempotencyKey: `aviso-teste/${r.userId}`,
});

describe("sendNoticeEmails", () => {
  it("envia a cada pessoa reservada e devolve quantas faltam", async () => {
    const repository = setup(
      [
        { userId: "u1", email: "a@exemplo.com" },
        { userId: "u2", email: "b@exemplo.com" },
      ],
      3,
    );
    const send = vi.fn().mockResolvedValue(undefined);
    const result = await sendNoticeEmails(
      { repository, sender: { send } },
      { audience, limit: 10, build },
    );
    expect(result).toEqual({ sent: 2, failed: 0, remaining: 3 });
    expect(send).toHaveBeenCalledTimes(2);
    expect(repository.release).not.toHaveBeenCalled();
    expect(repository.claim).toHaveBeenCalledWith(audience, 10);
  });

  it("desfaz só a reserva de quem falhou e segue com as demais", async () => {
    const repository = setup([
      { userId: "u1", email: "a@exemplo.com" },
      { userId: "u2", email: "b@exemplo.com" },
      { userId: "u3", email: "c@exemplo.com" },
    ]);
    const send = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("provedor fora do ar"))
      .mockResolvedValueOnce(undefined);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await sendNoticeEmails(
      { repository, sender: { send } },
      { audience, limit: 10, build },
    );
    expect(result.sent).toBe(2);
    expect(result.failed).toBe(1);
    expect(repository.release).toHaveBeenCalledTimes(1);
    expect(repository.release).toHaveBeenCalledWith("aviso-teste", "u2");
  });

  it("não envia nada quando ninguém foi reservado", async () => {
    const repository = setup([]);
    const send = vi.fn();
    const result = await sendNoticeEmails(
      { repository, sender: { send } },
      { audience, limit: 10, build },
    );
    expect(result).toEqual({ sent: 0, failed: 0, remaining: 0 });
    expect(send).not.toHaveBeenCalled();
  });
});
