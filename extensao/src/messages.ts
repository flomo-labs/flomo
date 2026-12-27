// Mensagens entre o popup, o script de conteúdo e o service worker.
import type { ExtensionWatchedInput } from "../../src/contracts/extension";
import type { ApiResult } from "./api";
import type { State } from "./detector";

export type ContentRequest = { type: "state" };
export type ContentResponse = State;

export type BackgroundRequest =
  | { type: "connect"; token: string }
  | { type: "disconnect" }
  | { type: "mark"; input: ExtensionWatchedInput }
  // Do script de conteúdo: há algo quase no fim e ainda não marcado.
  | { type: "badge"; key: string | null };

export type BackgroundResponse = ApiResult;
