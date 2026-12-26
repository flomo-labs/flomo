import type { StoryScene } from "../stories/story";
import { bookendsScene } from "../stage/scenes/bookends";
import { characterScene } from "../stage/scenes/character";
import { emotionScene } from "../stage/scenes/emotion";
import { eraScene } from "../stage/scenes/era";
import { favoritesScene } from "../stage/scenes/favorites";
import { genresScene } from "../stage/scenes/genres";
import { hoursScene } from "../stage/scenes/hours";
import { marathonScene } from "../stage/scenes/marathon";
import { monthsScene } from "../stage/scenes/months";
import { openingScene } from "../stage/scenes/opening";
import { profileScene } from "../stage/scenes/profile";
import type { Kit, Scene } from "../stage/scenes/scene";
import { seriesScene } from "../stage/scenes/series";
import { versusScene } from "../stage/scenes/versus";

export function buildScene(kit: Kit, story: StoryScene): Scene {
  switch (story.id) {
    case "opening":
      return openingScene(kit);
    case "hours":
      return hoursScene(kit);
    case "months":
      return monthsScene(kit, story.data);
    case "marathon":
      return marathonScene(kit, story.data);
    case "genres":
      return genresScene(kit, story.data);
    case "series":
      return seriesScene(kit, story.data);
    case "favorites":
      return favoritesScene(kit);
    case "emotion":
      return emotionScene(kit, story.data);
    case "character":
      return characterScene(kit, story.data);
    case "bookends":
      return bookendsScene(kit, story.data);
    case "era":
      return eraScene(kit, story.data);
    case "versus":
      return versusScene(kit, story.data);
    case "profile":
      return profileScene(kit);
  }
}
