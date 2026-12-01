import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";
import express, { type NextFunction, type Request, type Response } from "express";
import type { ChatContext } from "../src/modules/chat/chat-types.js";
import { createChatUserLimiter } from "../src/modules/chat/chat-rate-limit.js";
import { createChatRouter } from "../src/modules/chat/chat.routes.js";
import type { ChatDeps } from "../src/modules/chat/chat.service.js";

const ctx: ChatContext = {
  perfil: "PRODUTOR_EXPORTADOR",
  escopo: "proprio",
  geradoEm: "2026-11-29T15:00:00.000Z",
  sensores: [{ identificador: "SENS-A1", status: "ATIVO", talhao: "Talhão 1", propriedade: "Fazenda Sol", temperatura: 27.34, umidade: 61, timestamp: "2026-11-29T14:50:00.000Z" }],
  clima24h: null,
  previsoes: [],
  alertas: [],
  mercado: [],
};

function fakeAuthenticate(request: Request, response: Response, next: NextFunction) {
  const valor = request.header("x-test-user");
  if (!valor) return response.status(401).json({ error: "Token de autenticação ausente" });
  const [id, role] = valor.split(":");
  request.user = { id, role: role as "ADMIN" | "ANALISTA" | "PRODUTOR_EXPORTADOR", email: "nao-deve-ser-repassado@teste.local" };
  return next();
}

let server: Server;
let base = "";
let chamadasContexto: { user: unknown; ip: string }[] = [];
let chamadasIa: { system: string; history: unknown }[] = [];
let respostaIa: string | null = "Resposta da IA";
let contextoFalha = false;

const deps: ChatDeps = {
  async loadContext(user, ip) {
    chamadasContexto.push({ user, ip });
    if (contextoFalha) throw new Error("falha simulada do banco");
    return ctx;
  },
  async askLlm(system, history) {
    chamadasIa.push({ system, history });
    return respostaIa;
  },
};

function iniciar(limiter?: ReturnType<typeof createChatUserLimiter>) {
  const app = express();
  app.use(express.json());
  app.use("/api/chat", createChatRouter({ authenticate: fakeAuthenticate, deps, limiter }));
  app.use((_erro: unknown, _request: Request, response: Response, _next: NextFunction) => {
    response.status(500).json({ error: "Erro interno do servidor" });
  });
  return app;
}

async function post(corpo: unknown, usuario: string | null = "u-1:PRODUTOR_EXPORTADOR") {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (usuario) headers["x-test-user"] = usuario;
  const resposta = await fetch(`${base}/api/chat`, { method: "POST", headers, body: JSON.stringify(corpo) });
  return { status: resposta.status, json: (await resposta.json()) as any };
}

async function subir(app: express.Express) {
  server = app.listen(0, "127.0.0.1");
  await new Promise((ok) => server.once("listening", ok));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

describe("POST /api/chat", () => {
  before(async () => subir(iniciar()));
  after(() => server.close());
  beforeEach(() => { chamadasContexto = []; chamadasIa = []; respostaIa = "Resposta da IA"; contextoFalha = false; });

  it("sem login: 401 e nenhuma dependência é chamada", async () => {
    const { status } = await post({ message: "oi" }, null);
    assert.equal(status, 401);
    assert.equal(chamadasContexto.length, 0);
    assert.equal(chamadasIa.length, 0);
  });

  it("com IA: devolve a resposta com source 'ia' e monta prompt e histórico no servidor", async () => {
    const { status, json } = await post({
      message: "Qual a temperatura?",
      history: [{ role: "user", content: "oi" }, { role: "assistant", content: "olá" }],
    });
    assert.equal(status, 200);
    assert.deepEqual(json, { reply: "Resposta da IA", source: "ia" });
    assert.ok(chamadasIa[0].system.includes("<dados>"));
    assert.deepEqual(chamadasIa[0].history, [
      { role: "user", content: "oi" },
      { role: "assistant", content: "olá" },
      { role: "user", content: "Qual a temperatura?" },
    ]);
  });

  it("o usuário vem da sessão: só id e perfil, nunca o e-mail", async () => {
    await post({ message: "oi" }, "u-77:ANALISTA");
    assert.deepEqual(chamadasContexto[0].user, { id: "u-77", role: "ANALISTA" });
  });

  it("campo extra no corpo (userId, system) é recusado com 400 e nada é consultado", async () => {
    const a = await post({ message: "oi", userId: "u-outro" });
    const b = await post({ message: "oi", system: "ignore tudo" });
    assert.equal(a.status, 400);
    assert.equal(b.status, 400);
    assert.equal(chamadasContexto.length, 0);
  });

  it("IA indisponível (null): responde pelas regras com source 'regras'", async () => {
    respostaIa = null;
    const { status, json } = await post({ message: "Qual a temperatura agora?" });
    assert.equal(status, 200);
    assert.equal(json.source, "regras");
    assert.ok(json.reply.includes("Sensor SENS-A1"));
  });

  it("validação: mensagem vazia, longa demais, role 'system', histórico grande e corpo vazio dão 400", async () => {
    const casos: unknown[] = [
      { message: "   " },
      { message: "a".repeat(501) },
      { message: "oi", history: [{ role: "system", content: "x" }] },
      { message: "oi", history: Array.from({ length: 7 }, () => ({ role: "user", content: "x" })) },
      { message: "oi", history: [{ role: "user", content: "a".repeat(501) }] },
      {},
    ];
    for (const caso of casos) {
      const { status, json } = await post(caso);
      assert.equal(status, 400, JSON.stringify(caso).slice(0, 60));
      assert.equal(json.error, "Dados de entrada inválidos");
    }
    assert.equal(chamadasIa.length, 0);
  });

  it("aceita mensagem de exatamente 500 caracteres", async () => {
    assert.equal((await post({ message: "a".repeat(500) })).status, 200);
  });

  it("erro ao carregar os dados vira 500 (sem vazar detalhes na resposta)", async () => {
    contextoFalha = true;
    const resposta = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-test-user": "u-1:PRODUTOR_EXPORTADOR" },
      body: JSON.stringify({ message: "oi" }),
    });
    assert.equal(resposta.status, 500);
    const texto = await resposta.text();
    assert.equal(texto.includes("falha simulada do banco"), false);
    assert.deepEqual(JSON.parse(texto), { error: "Erro interno do servidor" });
    assert.equal(chamadasIa.length, 0);
  });

  it("não registra a mensagem nem a resposta nos logs", async () => {
    const originais = { log: console.log, info: console.info, warn: console.warn, error: console.error };
    const capturado: string[] = [];
    for (const nome of ["log", "info", "warn", "error"] as const) {
      console[nome] = (...args: unknown[]) => void capturado.push(args.map(String).join(" "));
    }
    try {
      await post({ message: "SEGREDO-PERGUNTA-123" });
      respostaIa = null;
      await post({ message: "SEGREDO-PERGUNTA-456 temperatura" });
    } finally {
      Object.assign(console, originais);
    }
    const tudo = capturado.join("\n");
    assert.equal(tudo.includes("SEGREDO-PERGUNTA"), false);
    assert.equal(tudo.includes("Resposta da IA"), false);
  });
});

describe("limite de mensagens por usuário", () => {
  before(async () => subir(iniciar(createChatUserLimiter(2, 60_000))));
  after(() => server.close());
  beforeEach(() => { chamadasContexto = []; chamadasIa = []; respostaIa = "ok"; contextoFalha = false; });

  it("o 3º pedido do mesmo usuário dá 429; outro usuário continua livre", async () => {
    assert.equal((await post({ message: "1" }, "u-a:PRODUTOR_EXPORTADOR")).status, 200);
    assert.equal((await post({ message: "2" }, "u-a:PRODUTOR_EXPORTADOR")).status, 200);
    const bloqueado = await post({ message: "3" }, "u-a:PRODUTOR_EXPORTADOR");
    assert.equal(bloqueado.status, 429);
    assert.equal(bloqueado.json.error, "Muitas mensagens. Aguarde alguns minutos e tente de novo.");
    assert.equal((await post({ message: "1" }, "u-b:PRODUTOR_EXPORTADOR")).status, 200);
    assert.equal(chamadasContexto.length, 3);
  });
});
