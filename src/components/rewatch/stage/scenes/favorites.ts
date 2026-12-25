import { frontCamera, mix, rotation, seg, sine } from "../math";
import { star } from "../geometry";
import { RAMPS } from "../palette";
import { cover, show, type Kit, type Scene } from "./scene";

// Uma estrela lapidada gira perto da câmera, tapa tudo e se afasta: atrás dela
// vêm as outras quatro.
export function favoritesScene(kit: Kit): Scene {
  return {
    seconds: 5.3,
    draw(t, drift) {
      show(kit.parts[0], t > 1.7);
      const cam = frontCamera({ zoom: cover(kit, t, 1.7, 4.2) });
      const near = seg(t, 0, 1.7, sine);
      for (let i = 4; i >= 0; i--) {
        const q = seg(t, 1.2 + i * 0.16, 4.5 + i * 0.16);
        const a = i * 1.257 + 0.6;
        // A primeira vem da câmera, e as outras do fundo.
        const from = i
          ? [180 + 420 * Math.cos(a), 320 + 520 * Math.sin(a), -900 - i * 160]
          : [180, mix(350, 330, near), mix(330, 700, near)];
        const at = [48 + i * 40, 206, 0].map((v, k) => mix(from[k], v, q));
        const spin =
          mix(mix(-0.9, 0.35, near) - i * 0.5, Math.PI * 2, q) +
          0.32 * Math.sin(drift * 0.8 + i * 0.7) * q;
        const turn = rotation(
          mix(-14, 0, q),
          (spin * 180) / Math.PI,
          mix(-24, 0, q) + i * 12 * (1 - q),
        );
        kit.stage.mesh(
          "solid",
          cam,
          star(at, turn, mix(i ? 150 : 215, 19, q)),
          {
            ramp: RAMPS.gold,
            k: [0.02, 1.02, 0, 0],
            q: [-0.45, -0.7, 0.62, 0],
          },
        );
      }
    },
  };
}
