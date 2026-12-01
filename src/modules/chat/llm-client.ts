import { env } from "../../config/env.js";

export type ChatTurn = { role: "user" | "assistant"; content: string };

// Chama o modelo de linguagem. Devolve o texto da resposta, ou null se algo falhar
// (sem chave, limite do plano gratuito estourado, erro de rede, tempo esgotado).
// Quem chama usa o null para cair no plano B por regras.
export async function askLlm(system: string, history: ChatTurn[]): Promise<string | null> {
  if (!env.GROQ_API_KEY || !env.AI_MODEL) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.AI_TIMEOUT_MS);

  try {
    const response = await fetch(`${env.AI_BASE_URL}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.AI_MODEL,
        temperature: 0.2,
        max_tokens: 400,
        messages: [{ role: "system", content: system }, ...history],
      }),
    });

    if (!response.ok) {
      console.warn(`[chat] IA indisponível (status ${response.status}); usando regras.`);
      return null;
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return data.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
