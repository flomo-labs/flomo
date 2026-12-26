import { glide, mix, rotation, seg, sine, zoom } from "../math";
import { cover, show, type Kit, type Scene } from "./scene";

// O carretel enche de filme, se afasta e se põe como um sol. As horas estavam
// atrás dele.
export function hoursScene(kit: Kit): Scene {
  return {
    seconds: 5,
    draw(t, drift) {
      show(kit.parts[0], t > 2.3); // só depois que ele cobre a tela toda
      const away = seg(t, 0.7, 4.2);
      const lift = seg(t, 0.5, 3.1);
      const spin = 620 * seg(t, 0, 4.9, glide) + drift * 9;
      kit.stage.reel({
        turn: rotation(mix(-58, 0, lift), mix(24, 0, lift), mix(-20, 0, lift)),
        at: [mix(-60, 0, away), mix(150, 0, away), 0],
        scale: zoom(3.1, 1, away),
        x: 180,
        // Em tela alta ele se põe na base da tela, não na do quadro.
        y: mix(330, 348 + kit.view.half, away),
        zoom: cover(kit, t, 2.2, 4.4),
        light: [mix(-500, 200, away), -420, 380],
        glare:
          mix(3, -0.9, seg(t, 0, 4.4, sine)) + 0.16 * Math.sin(drift * 0.4),
        spin: (spin * Math.PI) / 180,
        film: mix(84, 208, seg(t, 0, 3.8, sine)),
      });
    },
  };
}
