import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://127.0.0.1:5432/valesense_test?schema=public";
process.env.JWT_SECRET = "chave-jwt-falsa-de-teste-com-32-caracteres";
process.env.OTP_ENCRYPTION_KEY = "Y2hhdmUtYXV0ZW50aWNhZGlvLWZhbHNh";
process.env.GROQ_API_KEY = "chave-falsa-de-teste";
process.env.AI_MODEL = "modelo-falso";
process.env.AI_BASE_URL = "http://127.0.0.1:1";
process.env.AI_TIMEOUT_MS = "2000";

const [{ env }, { askLlm }] = await Promise.all([
  import("../src/config/env.js"),
  import("../src/modules/chat/llm-client.js"),
]);

let server: http.Server;
let modo: "ok" | "429" | "lento" | "vazio" = "ok";
let ultimaRequisicao: { auth: string | undefined; body: any } | null = null;

before(async () => {
  server = http.createServer((req, res) => {
    let corpo = "";
    req.on("data", (c) => (corpo += c));
    req.on("end", () => {
      ultimaRequisicao = { auth: req.headers.authorization, body: JSON.parse(corpo || "{}") };
      if (modo === "429") {
        res.writeHead(429);
        return res.end("{}");
      }
      const responder = () => {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
          choices: [{
            message: {
              content: modo === "vazio" ? "   " : "  Resposta do modelo  ",
            },
          }],
        }));
      };
      if (modo === "lento") return void setTimeout(responder, 400);
      responder();
    });
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  env.AI_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => server.close());

beforeEach(() => {
  modo = "ok";
  ultimaRequisicao = null;
  env.GROQ_API_KEY = "chave-falsa-de-teste";
  env.AI_MODEL = "modelo-falso";
  env.AI_TIMEOUT_MS = 2000;
});

describe("askLlm", () => {
  it("sem chave ou sem modelo devolve null e nem chama a rede", async () => {
    env.GROQ_API_KEY = undefined;
    assert.equal(await askLlm("sys", [{ role: "user", content: "oi" }]), null);
    env.GROQ_API_KEY = "x";
    env.AI_MODEL = undefined;
    assert.equal(await askLlm("sys", [{ role: "user", content: "oi" }]), null);
    assert.equal(ultimaRequisicao, null);
  });

  it("sucesso: devolve o texto sem espaços nas pontas e envia chave, modelo e mensagens", async () => {
    const texto = await askLlm("SISTEMA", [{ role: "user", content: "pergunta" }]);
    assert.equal(texto, "Resposta do modelo");
    assert.equal(ultimaRequisicao?.auth, "Bearer chave-falsa-de-teste");
    assert.equal(ultimaRequisicao?.body.model, "modelo-falso");
    assert.equal(ultimaRequisicao?.body.max_tokens, 400);
    assert.deepEqual(ultimaRequisicao?.body.messages, [
      { role: "system", content: "SISTEMA" },
      { role: "user", content: "pergunta" },
    ]);
  });

  it("status de erro (ex.: 429 do plano gratuito) devolve null", async () => {
    modo = "429";
    assert.equal(await askLlm("sys", [{ role: "user", content: "oi" }]), null);
  });

  it("resposta vazia devolve null", async () => {
    modo = "vazio";
    assert.equal(await askLlm("sys", [{ role: "user", content: "oi" }]), null);
  });

  it("tempo esgotado devolve null", async () => {
    modo = "lento";
    env.AI_TIMEOUT_MS = 50;
    assert.equal(await askLlm("sys", [{ role: "user", content: "oi" }]), null);
  });

  it("falha de rede devolve null", async () => {
    env.AI_BASE_URL = "http://127.0.0.1:1";
    assert.equal(await askLlm("sys", [{ role: "user", content: "oi" }]), null);
  });
});
