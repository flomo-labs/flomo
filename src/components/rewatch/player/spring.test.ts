import { describe, expect, it } from "vitest";
import { project, rubber, Spring } from "./spring";

describe("Spring", () => {
  it("chega ao destino sem passar dele", () => {
    const spring = new Spring(0, 0.4);
    spring.to = 1;
    let top = 0;
    for (let i = 0; i < 120; i++) {
      spring.step(1 / 60);
      top = Math.max(top, spring.x);
    }
    expect(spring.resting).toBe(true);
    expect(spring.x).toBe(1);
    expect(top).toBeLessThanOrEqual(1);
  });

  it("dá o mesmo resultado com passos de tamanhos diferentes", () => {
    const [a, b] = [new Spring(0, 0.5), new Spring(0, 0.5)];
    a.to = b.to = 10;
    a.step(0.2);
    for (let i = 0; i < 20; i++) b.step(0.01);
    expect(a.x).toBeCloseTo(b.x, 6);
  });
});

it("project segue a direção do dedo", () => {
  expect(project(1000)).toBeCloseTo(199, 0);
  expect(project(-1000)).toBeCloseTo(-199, 0);
});

it("rubber anda cada vez menos", () => {
  expect(rubber(10, 100)).toBeLessThan(10);
  expect(rubber(1000, 100)).toBeLessThan(100);
});
