import { authenticate } from "../../middleware/authenticate.js";
import { loadChatContext } from "./chat-data.js";
import { createChatUserLimiter } from "./chat-rate-limit.js";
import { createChatRouter } from "./chat.routes.js";
import { askLlm } from "./llm-client.js";

export const chatRouter = createChatRouter({
  authenticate,
  limiter: createChatUserLimiter(),
  deps: { loadContext: loadChatContext, askLlm },
});
