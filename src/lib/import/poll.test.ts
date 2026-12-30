import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POLL_MAX_MS, POLL_MIN_MS, pollDelay, pollWhileVisible } from "./poll";

function fakePage() {
  let listener: (() => void) | null = null;
  const page = {
    hidden: false,
    addEventListener: (_: string, fn: () => void) => {
      listener = fn;
    },
    removeEventListener: () => {
      listener = null;
    },
    show(visible: boolean) {
      page.hidden = !visible;
      listener?.();
    },
  };
  return page;
}

describe("pollWhileVisible", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("espaça as consultas até o teto", () => {
    expect(pollDelay(0)).toBe(POLL_MIN_MS);
    expect(pollDelay(1)).toBeGreaterThan(POLL_MIN_MS);
    expect(pollDelay(20)).toBe(POLL_MAX_MS);
  });

  it("não consulta com a aba escondida e consulta na volta", async () => {
    const page = fakePage();
    const run = vi.fn(async () => true);
    const stop = pollWhileVisible(run, page);
    page.show(false);
    await vi.advanceTimersByTimeAsync(10 * POLL_MAX_MS);
    expect(run).not.toHaveBeenCalled();
    page.show(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(run).toHaveBeenCalledTimes(1);
    stop();
  });

  it("para quando a importação termina", async () => {
    const page = fakePage();
    const run = vi.fn(async () => false);
    pollWhileVisible(run, page);
    await vi.advanceTimersByTimeAsync(10 * POLL_MAX_MS);
    page.show(true);
    await vi.advanceTimersByTimeAsync(10 * POLL_MAX_MS);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("não duplica a consulta em voo ao voltar à aba", async () => {
    const page = fakePage();
    let finish: (more: boolean) => void = () => {};
    const run = vi.fn(() => new Promise<boolean>((r) => (finish = r)));
    const stop = pollWhileVisible(run, page);
    await vi.advanceTimersByTimeAsync(POLL_MIN_MS);
    page.show(false);
    page.show(true);
    expect(run).toHaveBeenCalledTimes(1);
    finish(true);
    await vi.advanceTimersByTimeAsync(POLL_MAX_MS);
    expect(run).toHaveBeenCalledTimes(2);
    stop();
  });
});
