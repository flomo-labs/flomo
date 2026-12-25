import type { ReactNode } from "react";
import type { RewatchTone } from "../rewatch-tone";
import type { BookendsData } from "../stage/scenes/bookends";
import type { CharacterData } from "../stage/scenes/character";
import type { EmotionData } from "../stage/scenes/emotion";
import type { EraData } from "../stage/scenes/era";
import type { GenresData } from "../stage/scenes/genres";
import type { MarathonData } from "../stage/scenes/marathon";
import type { MonthsData } from "../stage/scenes/months";
import type { SeriesData } from "../stage/scenes/series";
import type { VersusData } from "../stage/scenes/versus";

// Dado de cada cena, já pronto para desenhar.
export type SceneData = {
  opening: null;
  hours: null;
  months: MonthsData;
  marathon: MarathonData;
  genres: GenresData;
  series: SeriesData;
  favorites: null;
  emotion: EmotionData;
  character: CharacterData;
  bookends: BookendsData;
  era: EraData;
  versus: VersusData;
  profile: null;
};

export type StoryId = keyof SceneData;
export type StoryScene = {
  [Id in StoryId]: { id: Id; data: SceneData[Id] };
}[StoryId];

export type Story = StoryScene & {
  tone: RewatchTone;
  // Assunto do story, para o leitor de tela.
  label: string;
  body: ReactNode;
};
