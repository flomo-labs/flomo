import { describe, expect, it, vi } from "vitest";
import type {
  NotificationEmailRecipient,
  NotificationEmailRepository,
  OutgoingEmail,
} from "./ports";
import { sendNotificationEmails } from "./send-notification-emails";

const recipient = (sourceId: string): NotificationEmailRecipient => ({
  userId: "u1",
  email: "a@exemplo.com",
  type: "moderation_notice",
  sourceId,
});

const build = (r: NotificationEmailRecipient): OutgoingEmail => ({
  to: r.email,
  subject: r.sourceId,
  html: "<p>oi</p>",
  text: "oi",
});

describe("sendNotificationEmails", () => {
  it("desfaz só a reserva de quem falhou e segue, mesmo sem conseguir desfazer", async () => {
    const repository: NotificationEmailRepository = {
      claim: vi
        .fn()
        .mockResolvedValue([recipient("a"), recipient("b"), recipient("c")]),
      release: vi.fn().mockRejectedValue(new Error("banco fora do ar")),
      optOutOfFollowRequests: vi.fn(),
    };
    const send = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("provedor fora do ar"))
      .mockResolvedValueOnce(undefined);
    vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await sendNotificationEmails(
      { repository, sender: { send } },
      { limit: 10, build },
    );

    expect(result).toEqual({ sent: 2, failed: 1 });
    expect(repository.claim).toHaveBeenCalledWith(10);
    expect(repository.release).toHaveBeenCalledTimes(1);
    expect(repository.release).toHaveBeenCalledWith(recipient("b"));
  });
});
