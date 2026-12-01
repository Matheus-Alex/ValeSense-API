import type { ChatUser } from "./chat-data.js";
import { buildSystemPrompt } from "./chat-prompt.js";
import { responderPorRegras } from "./chat-rules.js";
import type { ChatContext } from "./chat-types.js";
import type { ChatTurn } from "./llm-client.js";

export type ChatDeps = {
  loadContext: (user: ChatUser, ip: string) => Promise<ChatContext>;
  askLlm: (system: string, history: ChatTurn[]) => Promise<string | null>;
};

export type ChatAnswer = { reply: string; source: "ia" | "regras" };

export async function answerChat(
  deps: ChatDeps,
  user: ChatUser,
  ip: string,
  message: string,
  history: ChatTurn[],
): Promise<ChatAnswer> {
  const ctx = await deps.loadContext(user, ip);
  const reply = await deps.askLlm(buildSystemPrompt(ctx), [...history, { role: "user", content: message }]);
  if (reply) return { reply, source: "ia" };
  return { reply: responderPorRegras(message, ctx), source: "regras" };
}
