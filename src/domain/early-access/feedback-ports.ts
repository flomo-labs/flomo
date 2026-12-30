import type {
  FeedbackKind,
  SubmitFeedbackInput,
  UsageEvent,
  WeeklyUseAnswer,
} from "@/contracts/feature-feedback";
import type { EarlyAccessRepository, ProfileSummary } from "./ports";

export type FeedbackSummary = {
  members: number;
  activated: number;
  completed: number;
  undone: number;
  responses: number;
  respondents: number;
  ratingAverage: number | null;
  ratingMedian: number | null;
  weeklyYesPercent: number | null;
};

export type FeedbackAnswer = {
  id: string;
  profile: ProfileSummary | null;
  kind: FeedbackKind;
  rating: number | null;
  comment: string | null;
  wouldUseWeekly: WeeklyUseAnswer | null;
  extraAnswer: string | null;
  createdAt: Date;
};

export type FeatureInTest = { key: string; name: string };

export interface FeatureFeedbackRepository {
  // O que está em acesso antecipado para quem chama (nada para quem não é
  // membro, e nada do que já foi liberado para todos).
  featuresInTest(): Promise<FeatureInTest[]>;
  // `already_answered`: o cartão desta funcionalidade já foi respondido.
  add(
    userId: string,
    input: SubmitFeedbackInput,
  ): Promise<"ok" | "already_answered">;
  // Pelo cartão ou pelo botão: responder encerra o pedido.
  hasAnswer(userId: string, featureKey: string): Promise<boolean>;
  addEvent(
    userId: string,
    featureKey: string,
    event: UsageEvent,
  ): Promise<void>;
  // Só quem administra (o banco recusa os demais).
  summary(featureKey: string): Promise<FeedbackSummary>;
  // Das mais novas para as mais antigas.
  list(featureKey: string): Promise<FeedbackAnswer[]>;
}

export type FeedbackDeps = {
  earlyAccess: EarlyAccessRepository;
  feedback: FeatureFeedbackRepository;
};
