import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { answerChat, type ChatDeps } from "./chat.service.js";

const bodySchema = z
  .object({
    message: z.string().trim().min(1).max(500),
    history: z
      .array(
        z
          .object({
            role: z.enum(["user", "assistant"]),
            content: z.string().min(1).max(500),
          })
          .strict(),
      )
      .max(6)
      .default([]),
  })
  .strict();

type ChatRouterOptions = {
  authenticate: RequestHandler;
  deps: ChatDeps;
  limiter?: RequestHandler;
};

export function createChatRouter({ authenticate, deps, limiter }: ChatRouterOptions) {
  const router = Router();
  const antesDoHandler: RequestHandler[] = limiter ? [authenticate, limiter] : [authenticate];

  router.post("/", ...antesDoHandler, async (request, response, next) => {
    try {
      const parsed = bodySchema.safeParse(request.body);
      if (!parsed.success) {
        return response
          .status(400)
          .json({ error: "Dados de entrada inválidos", details: parsed.error.flatten().fieldErrors });
      }

      const user = { id: request.user!.id, role: request.user!.role };
      const answer = await answerChat(deps, user, request.ip ?? "desconhecido", parsed.data.message, parsed.data.history);
      return response.status(200).json(answer);
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
