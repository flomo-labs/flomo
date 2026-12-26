import { frontCamera, mix, rotation, seg, sine, turned } from "../math";
import { RAMPS } from "../palette";
import { quad, type Sheets } from "../renderer";
import { imageSheets } from "../sheets";
import { project, show, type Kit, type Scene } from "./scene";

// O cartão do perfil chega girando, com a insígnia no verso em relevo de calor,
// e a película holográfica pega a luz conforme ele inclina. A frente é HTML da
// página (`data-floor`), na mesma câmera.
const WIDTH = 300;
const HEIGHT = 424;

export function profileScene(kit: Kit): Scene {
  const foil = kit.floor.querySelector<HTMLElement>("[data-foil]");
  const insignia = kit.floor.querySelector<HTMLImageElement>(
    "[data-insignia] img",
  );
  let badge: Sheets | null = null;
  if (insignia) {
    imageSheets(kit.stage, insignia.src).then(
      (sheets) => (badge = sheets),
      () => {}, // sem a insígnia, o verso fica só com o relevo
    );
  }
  return {
    seconds: 5.2,
    draw(t, drift) {
      const p = seg(t, 0.2, 4.4);
      const sway = seg(t, 3.2, 5, sine);
      const pan =
        mix(-500, 0, seg(t, 0, 4.4, sine)) + sway * 13 * Math.sin(drift * 0.8);
      const tilt = mix(20, 0, p) + sway * 7 * Math.sin(drift * 0.57 + 1);
      const turn = rotation(tilt, pan, mix(-16, 0, p));
      const at = [180, mix(330, 304, p), mix(640, 0, p)];
      const face = turn[2][2] > 0;
      const cam = frontCamera();
      const place = (x: number, y: number) =>
        turned(turn, [x, y, 0]).map((v, i) => v + at[i]);
      kit.stage.mesh(
        "card",
        cam,
        [
          quad(
            (u, v) => place((u - 0.5) * WIDTH, (v - 0.5) * HEIGHT),
            turn.map((row) => row[2]),
            face ? 0 : 1,
          ),
        ],
        {
          ramp: face ? RAMPS.steel : RAMPS.relief,
          k: [pan / 42, tilt / 30, 1, badge ? 1 : 0],
          sheets: badge,
        },
      );

      const corner = [...place(-WIDTH / 2, -HEIGHT / 2), 1];
      const line = (row: number[]) => [
        row[0] * turn[0][0] + row[1] * turn[1][0] + row[2] * turn[2][0],
        row[0] * turn[0][1] + row[1] * turn[1][1] + row[2] * turn[2][1],
        row.reduce((total, v, i) => total + v * corner[i], 0),
      ];
      project(
        kit.floor,
        line(cam.px),
        line(cam.py),
        line(cam.pw),
        kit.view.unit,
      );
      // O nome é impresso na mesma película.
      if (foil) {
        foil.style.backgroundPosition = `${50 + pan * 2.6 - tilt * 1.8}% 0`;
      }
      show(kit.floor, face && t > 0.5);
    },
  };
}
