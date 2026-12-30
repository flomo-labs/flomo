// Consulta do andamento da importação em segundo plano. Cada consulta é uma
// chamada ao servidor, que gasta CPU da hospedagem (#656): o intervalo cresce
// enquanto a importação segue e nada é consultado com a aba escondida.

export const POLL_MIN_MS = 5_000;
export const POLL_MAX_MS = 30_000;

export function pollDelay(attempt: number): number {
  return Math.min(POLL_MIN_MS * 1.5 ** attempt, POLL_MAX_MS);
}

type Visibility = {
  readonly hidden: boolean;
  addEventListener(type: "visibilitychange", listener: () => void): void;
  removeEventListener(type: "visibilitychange", listener: () => void): void;
};

// `run` devolve `false` quando não há mais o que acompanhar. Voltar à aba
// consulta na hora e recomeça do menor intervalo. Devolve quem encerra.
export function pollWhileVisible(
  run: () => Promise<boolean>,
  page: Visibility = document,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let attempt = 0;
  let running = false;
  let stopped = false;

  function schedule() {
    if (stopped || page.hidden) return;
    timer = setTimeout(() => void tick(), pollDelay(attempt));
  }

  async function tick() {
    running = true;
    const more = await run();
    running = false;
    if (!more) return stop();
    attempt++;
    schedule();
  }

  function onVisibility() {
    clearTimeout(timer);
    if (page.hidden) return;
    attempt = 0;
    // Com uma consulta em voo, ela mesma agenda a próxima.
    if (!running) void tick();
  }

  function stop() {
    stopped = true;
    clearTimeout(timer);
    page.removeEventListener("visibilitychange", onVisibility);
  }

  page.addEventListener("visibilitychange", onVisibility);
  schedule();
  return stop;
}
