import type { StoryScene } from "../stories/story";
import { clamp, mix, WIDTH } from "../stage/math";
import { Renderer } from "../stage/renderer";
import type { Kit, Scene } from "../stage/scenes/scene";
import { grainTile, posterSheets } from "../stage/sheets";
import { buildScene } from "./build-scene";
import { project, rubber, Spring } from "./spring";

// Motor dos stories, fora do React: gestos, molas e o relógio das cenas. O
// React desenha o HTML uma vez e o motor só mexe em `style` e `inert` dos
// elementos marcados com `data-*`.

// Tempo de leitura depois de cada cena, antes de passar sozinho.
const READ_SECONDS = 5;
// Espera máxima pelos pôsteres antes de começar.
const LOAD_SECONDS = 2;
const TAP_MS = 260;
const HOLD_MS = 220;
const CLOSE_PULL = 200;
const CARD_RADIUS = 28;

type Point = { x: number; y: number; at: number };
type Touch = {
  id: number;
  start: Point;
  trail: Point[];
  axis: "" | "x" | "y";
  // Pegou a tela no meio do fechamento.
  catching: boolean;
  from: Point;
  pos: number;
  index: number;
  dx: number;
  dy: number;
};
type Frame = {
  el: HTMLElement;
  chrome: HTMLElement;
  pins: HTMLElement[];
  bars: HTMLElement[];
  parts: HTMLElement[];
  scene?: Scene;
};

export type EngineOptions = {
  root: HTMLElement;
  // Cartão da página de onde os stories saem e para onde voltam.
  hero: HTMLElement | null;
  stories: StoryScene[];
  posters: (string | null)[];
  onIndex: (index: number) => void;
  onPaused: (paused: boolean) => void;
  onClosed: () => void;
};

const all = (root: HTMLElement, name: string) => [
  ...root.querySelectorAll<HTMLElement>(`[data-${name}]`),
];

export class StoryEngine {
  private readonly player: HTMLElement;
  private readonly pages: HTMLElement;
  private readonly wash: HTMLElement;
  private readonly face: HTMLElement;
  private readonly dim: HTMLElement;
  private readonly arrows: HTMLElement[];
  private readonly canvas: HTMLCanvasElement;
  private readonly frames: Frame[];
  private readonly last: number;
  private stage: Renderer | null;
  private readonly view = { half: 320, unit: 1 };
  private pool: Kit["pool"] | null = null;
  // Onde o palco fica, e o cartão da página, em pontos da janela.
  private box = { x: 0, y: 0, width: WIDTH, height: 640 };
  private home = { x: 0, y: 0, width: WIDTH, height: 200, radius: 0 };
  private radius = 0;

  private readonly pos = new Spring(0, 0.52);
  private readonly open = new Spring(0, 0.45);
  private readonly dx = new Spring(0, 0.4);
  private readonly dy = new Spring(0, 0.4);
  private readonly press = new Spring(0, 0.18);
  private readonly chrome = new Spring(1, 0.3);
  private grip = { x: 0, y: 0 };
  private touch: Touch | null = null;

  private index = 0;
  private paused = false;
  private loading = true;
  private waited = 0;
  private fade = 1;
  // Quanto do story atual já passou, de 0 a 1.
  private timer = 0;
  private drift = 0;
  private readonly time: number[];
  private readonly playing: boolean[];

  private raf = 0;
  private before = 0;
  private alive = true;
  private readonly motion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  private readonly abort = new AbortController();
  private readonly resizer: ResizeObserver;

  constructor(private readonly options: EngineOptions) {
    const { root, stories, posters } = options;
    const one = (name: string) => all(root, name)[0];
    this.player = one("player");
    this.pages = one("pages");
    this.wash = one("wash");
    this.face = one("face");
    this.dim = one("dim");
    this.arrows = all(root, "arrow");
    // Um canvas por motor: ao sair, ele devolve a placa de vídeo na hora.
    this.canvas = document.createElement("canvas");
    one("scene").append(this.canvas);
    const chromes = all(root, "chrome");
    const grain = `url(${grainTile().toDataURL()})`;
    this.frames = all(root, "frame").map((el, i) => {
      el.style.backgroundImage = grain;
      el.style.backgroundSize = "85px";
      return {
        el,
        chrome: chromes[i],
        pins: all(chromes[i], "pin"),
        bars: all(chromes[i], "bar"),
        parts: all(el, "part"),
      };
    });
    this.last = stories.length - 1;
    this.time = stories.map(() => 0);
    this.playing = stories.map(() => false);
    this.stage = Renderer.create(this.canvas);
    if (this.stage) {
      const { sheets, ready } = posterSheets(this.stage, posters, {
        width: 500,
        size: "w500",
      });
      this.pool = { sheets, size: posters.length };
      ready.then(() => {
        this.loading = false;
      });
    } else {
      this.loading = false;
    }

    const { signal } = this.abort;
    this.player.addEventListener("pointerdown", this.down, { signal });
    this.player.addEventListener("pointermove", this.move, { signal });
    this.player.addEventListener("pointerup", (e) => this.up(e, false), {
      signal,
    });
    this.player.addEventListener("pointercancel", (e) => this.up(e, true), {
      signal,
    });
    this.canvas.addEventListener("webglcontextlost", this.lose, { signal });
    this.motion.addEventListener("change", () => this.wake(), { signal });
    // Aba escondida não consome o tempo do story.
    document.addEventListener("visibilitychange", () => this.wake(), {
      signal,
    });
    this.resizer = new ResizeObserver(() => {
      this.measure();
      this.wake();
    });
    this.resizer.observe(root);
    this.borrowFace();
    this.measure();
    this.open.to = 1;
    this.draw();
    this.wake();
  }

  destroy() {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    this.abort.abort();
    this.resizer.disconnect();
    this.stage?.destroy();
    this.canvas.remove();
    if (this.options.hero) this.options.hero.style.visibility = "";
  }

  private get still() {
    return this.motion.matches;
  }

  private seconds(i: number) {
    return this.frames[i].scene?.seconds ?? 0;
  }

  // Cópia do cartão da página, para o story nascer dele.
  private borrowFace() {
    const { hero } = this.options;
    if (!hero) return;
    const copy = hero.cloneNode(true) as HTMLElement;
    copy.inert = true;
    this.face.replaceChildren(copy);
  }

  private measure() {
    const style = getComputedStyle(this.player);
    const [width, height] = [style.width, style.height].map(parseFloat);
    if (!width || !height) return;
    const { clientWidth, clientHeight } = this.options.root;
    this.box = {
      x: (clientWidth - width) / 2,
      y: (clientHeight - height) / 2,
      width,
      height,
    };
    this.radius = width < clientWidth - 2 ? CARD_RADIUS : 0;
    this.view.unit = width / WIDTH;
    this.view.half = height / this.view.unit / 2;
    this.stage?.resize(width, height);
    const { hero } = this.options;
    if (hero) {
      const { x, y, width, height } = hero.getBoundingClientRect();
      const radius = parseFloat(getComputedStyle(hero).borderTopLeftRadius);
      this.home = { x, y, width, height, radius: radius || 0 };
    } else {
      this.home = { ...this.box, radius: this.radius };
    }
    this.face.style.width = `${this.home.width}px`;
    this.face.style.transform = `scale(${width / this.home.width})`;
  }

  // Sem placa de vídeo, o texto de cada story continua ali.
  private readonly lose = () => {
    this.stage = null;
    this.loading = false;
    this.canvas.hidden = true;
    for (const { el, parts, chrome } of this.frames) {
      chrome.style.color = "";
      for (const part of [...parts, ...all(el, "floor")]) {
        part.style.visibility = "inherit";
        part.style.transform = "";
      }
      for (const roll of all(el, "credits")) roll.style.visibility = "hidden";
    }
    this.wake();
  };

  private prepare(i: number) {
    const frame = this.frames[i];
    if (!frame || frame.scene || !this.stage || !this.pool) return;
    const { el, chrome, parts } = frame;
    const kit: Kit = {
      stage: this.stage,
      view: this.view,
      pool: this.pool,
      parts,
      floor: all(el, "floor")[0] ?? el,
      root: el,
      tint: (white) => {
        chrome.style.color = white ? "#fff" : "";
      },
    };
    frame.scene = buildScene(kit, this.options.stories[i]);
  }

  hide() {
    this.touch = null;
    this.press.to = 0;
    this.open.to = 0;
    const hero = this.options.hero?.getBoundingClientRect();
    if (hero) this.home = { ...this.home, x: hero.x, y: hero.y };
    this.wake();
  }

  next() {
    this.go(this.index + 1);
  }

  previous() {
    this.go(this.index - 1);
  }

  toggle() {
    this.paused = !this.paused;
    this.options.onPaused(this.paused);
    this.wake();
  }

  private go(to: number, velocity?: number) {
    const next = clamp(to, 0, this.last);
    if (velocity !== undefined) this.pos.velocity = velocity;
    if (next !== this.index) {
      this.index = next;
      this.timer = 0;
      this.options.onIndex(next);
      if (this.still) {
        this.pos.set(next);
        this.fade = 0;
      }
    } else if (to !== next && velocity === undefined && !this.still) {
      // Nas pontas, um empurrão curto diz que não há mais nada.
      this.pos.velocity = to > next ? 0.9 : -0.9;
    }
    this.pos.to = next;
    this.wake();
  }

  private point(e: PointerEvent): Point {
    return { x: e.clientX, y: e.clientY, at: performance.now() };
  }

  private readonly down = (e: PointerEvent) => {
    if (this.touch || e.button > 0) return;
    if ((e.target as Element).closest("button")) return;
    this.player.setPointerCapture(e.pointerId);
    const start = this.point(e);
    this.touch = {
      id: e.pointerId,
      start,
      trail: [start],
      axis: "",
      catching: this.open.to === 0,
      from: start,
      pos: this.pos.x,
      index: this.index,
      dx: 0,
      dy: 0,
    };
    this.open.to = 1;
    this.press.to = 1;
    this.wake();
  };

  private readonly move = (e: PointerEvent) => {
    const touch = this.touch;
    if (!touch || e.pointerId !== touch.id) return;
    const p = this.point(e);
    const [x, y] = [p.x - touch.start.x, p.y - touch.start.y];
    touch.trail.push(p);
    while (touch.trail.length > 2 && p.at - touch.trail[0].at > 90) {
      touch.trail.shift();
    }
    if (!touch.axis && Math.hypot(x, y) > 8) {
      touch.axis = Math.abs(x) > Math.abs(y) ? "x" : "y";
      touch.from = p;
      touch.pos = this.pos.x;
      touch.index = this.index;
      touch.dx = this.dx.x;
      touch.dy = this.dy.x;
      this.press.to = 0;
      this.grip = { x: p.x - this.box.x, y: p.y - this.box.y };
    }
    if (touch.axis === "x" && !this.still) {
      let at = touch.pos - (p.x - touch.from.x) / this.box.width;
      if (at < 0) at = rubber(at, 1);
      if (at > this.last) at = this.last + rubber(at - this.last, 1);
      this.pos.set(clamp(at, touch.index - 1, touch.index + 1));
    }
    if (touch.axis === "y") {
      const pull = touch.dy + p.y - touch.from.y;
      this.dy.set(pull > 0 ? pull : rubber(pull, this.box.height) * 0.5);
      this.dx.set(pull > 0 ? touch.dx + p.x - touch.from.x : 0);
    }
    this.wake();
  };

  private up(e: PointerEvent, cancelled: boolean) {
    const touch = this.touch;
    if (!touch || e.pointerId !== touch.id) return;
    this.touch = null;
    this.press.to = 0;
    const p = this.point(e);
    const from = touch.trail[0];
    const dt = Math.max(0.016, (p.at - from.at) / 1000);
    const [vx, vy] = [(p.x - from.x) / dt, (p.y - from.y) / dt];
    const { width } = this.box;
    if (touch.axis === "x") {
      const end = this.still
        ? touch.index - (p.x - touch.start.x) / 60
        : this.pos.x - project(vx, 0.998) / width;
      this.go(
        clamp(
          cancelled ? touch.index : Math.round(end),
          touch.index - 1,
          touch.index + 1,
        ),
        this.still ? 0 : -vx / width,
      );
    } else if (touch.axis === "y") {
      this.dy.velocity = vy;
      this.dx.velocity = vx;
      this.dy.to = 0;
      this.dx.to = 0;
      if (!cancelled && this.dy.x + project(vy) > CLOSE_PULL) this.hide();
    } else if (
      !cancelled &&
      !touch.catching &&
      p.at - touch.start.at < TAP_MS
    ) {
      // Terço da esquerda volta, o resto avança.
      this.go(this.index + (p.x - this.box.x < width / 3 ? -1 : 1));
    }
    this.wake();
  }

  private wake() {
    if (this.raf || !this.alive) return;
    this.before = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number) => {
    this.raf = 0;
    if (!this.alive) return;
    const dt = clamp((now - this.before) / 1000, 0, 0.05);
    this.before = now;
    const { touch } = this;
    const held =
      !!touch && !touch.axis && performance.now() - touch.start.at > HOLD_MS;
    this.chrome.to = held ? 0 : 1;
    if (touch?.axis !== "x") this.pos.step(dt);
    if (touch?.axis !== "y") {
      this.dx.step(dt);
      this.dy.step(dt);
    }
    for (const s of [this.open, this.press, this.chrome]) s.step(dt);
    this.fade = Math.min(1, this.fade + dt / 0.2);

    const active = this.open.to === 1;
    this.advance(dt, active && !held && !this.paused);
    this.draw();
    if (!active && this.open.resting) {
      this.options.onClosed();
      return;
    }
    const springs = [this.pos, this.open, this.dx, this.dy];
    const moving = [...springs, this.press, this.chrome].some(
      (s) => !s.resting,
    );
    const running = active && !this.paused && !this.still && !document.hidden;
    if (moving || running || touch || this.fade < 1 || this.loading) {
      this.raf ||= requestAnimationFrame(this.tick);
    }
  };

  // A cena começa com o quadro ainda chegando e toca uma vez. Quem volta
  // encontra o story pronto.
  private advance(dt: number, run: boolean) {
    const n = this.index;
    if (this.open.x > 0.5) this.waited += dt;
    if (this.waited > LOAD_SECONDS) this.loading = false;
    if (this.loading && !this.still) return;
    if (this.open.x > 0.5 && Math.abs(this.pos.x - n) < 0.55) {
      this.playing[n] = true;
    }
    this.playing.forEach((played, i) => {
      if (played && (this.still || Math.abs(this.pos.x - i) >= 0.999)) {
        this.time[i] = this.seconds(i);
      }
    });
    if (!run) return;
    this.drift += dt;
    if (this.playing[n]) {
      this.time[n] = Math.min(this.seconds(n), this.time[n] + dt);
      // O próximo story é preparado enquanto este toca.
      if (this.time[n] > 0.8) this.prepare(n + 1);
    }
    if (!this.touch && !this.still && this.open.x > 0.95) {
      this.timer = Math.min(
        1,
        this.timer + dt / (this.seconds(n) + READ_SECONDS),
      );
      if (this.timer === 1 && n < this.last) this.go(n + 1);
    }
  }

  private draw() {
    this.drawPlayer();
    const { still } = this;
    this.pages.style.opacity = String(this.fade);
    const done = still ? 1 : this.timer;
    this.frames.forEach((frame, n) => {
      const x = (n - this.pos.x) * WIDTH;
      const shown = Math.abs(x) < WIDTH - 0.05;
      const { el, chrome, pins, bars } = frame;
      for (const layer of [el, chrome]) {
        layer.style.visibility = shown ? "visible" : "hidden";
      }
      el.inert = n !== this.index;
      if (!shown) return;
      const place = x * this.view.unit;
      el.style.transform = `translateX(${place}px)`;
      chrome.style.transform = el.style.transform;
      // O cabeçalho fica parado enquanto o quadro passa.
      for (const pin of pins) {
        pin.style.transform = `translateX(${-place}px)`;
        pin.style.opacity = String(this.chrome.x);
      }
      bars.forEach((bar, i) => {
        const filled = clamp(this.index + done - i, 0, 1);
        bar.style.transform = `translateX(${(filled - 1) * 101}%)`;
      });
      this.prepare(n);
      if (!this.stage || !frame.scene) return;
      this.stage.page(x);
      frame.scene.draw(
        still ? this.seconds(n) : this.time[n],
        still ? 0 : this.drift,
      );
    });
  }

  // Do cartão da página à tela cheia, e o puxão para fechar.
  private drawPlayer() {
    const { box, home, still } = this;
    const open = clamp(this.open.x, 0, 1.02);
    const pull = clamp(this.dy.x / box.height, 0, 1);
    const size = 1 - 0.32 * pull - 0.012 * this.press.x;
    const pressed = this.press.x > 0.01 && pull === 0;
    const grip = pressed ? { x: box.width / 2, y: box.height / 2 } : this.grip;
    const full = {
      x: box.x + this.dx.x + grip.x * (1 - size),
      y: box.y + this.dy.x + grip.y * (1 - size),
    };
    const k = still ? 1 : open;
    const small = home.width / box.width;
    const cut = Math.max(0, mix(box.height - home.height / small, 0, k));
    const round = mix(
      home.radius / small,
      clamp(this.radius + pull * 160 + this.press.x * 10, 0, CARD_RADIUS),
      k,
    );
    const { style } = this.player;
    style.transform = `translate(${mix(home.x, full.x, k)}px, ${mix(home.y, full.y, k)}px) scale(${mix(small, size, k)})`;
    style.clipPath =
      cut < 0.1 && round < 0.1
        ? "none"
        : `inset(0 0 ${cut}px round ${round}px)`;
    style.opacity = still ? String(clamp(open)) : "1";
    style.visibility = "visible";
    // Um texto sai antes de o outro entrar, sem sobrepor os dois.
    this.wash.style.opacity = String(still ? 0 : clamp((0.75 - open) / 0.2));
    this.face.style.opacity = String(still ? 0 : clamp((0.45 - open) / 0.3));
    this.dim.style.opacity = String(clamp(open) * (1 - 0.6 * pull));
    for (const arrow of this.arrows) {
      // Só depois que o quadro saiu do lugar delas, e sem a transição do botão.
      const moving = open < 0.99;
      arrow.style.transition = moving ? "none" : "";
      arrow.style.opacity = moving ? String(clamp((open - 0.9) / 0.09)) : "";
    }
    const { hero } = this.options;
    if (hero) hero.style.visibility = still || open < 0.003 ? "" : "hidden";
  }
}
