import type { Request } from "express";
import rateLimit from "express-rate-limit";

export function createChatUserLimiter(limit = 20, windowMs = 10 * 60 * 1000) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Muitas mensagens. Aguarde alguns minutos e tente de novo." },
    keyGenerator: (request: Request) => request.user?.id ?? "sem-usuario",
  });
}
