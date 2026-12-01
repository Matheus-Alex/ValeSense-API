import type { ChatContext } from "./chat-types.js";
import { dataCurta, dataHora, numero } from "./chat-prompt.js";

export const PERGUNTAS_SUGERIDAS = [
  "Qual a temperatura e a umidade agora?",
  "Tem algum alerta?",
  "Quais são as previsões?",
  "Como está o preço da uva?",
] as const;

type Intencao = "alertas" | "previsoes" | "clima" | "mercado" | "ajuda";

const INTENCOES: ReadonlyArray<readonly [Intencao, RegExp]> = [
  ["alertas", /alert|aviso|risco/],
  ["previsoes", /previs|colheita|janela|exporta/],
  ["clima", /temperatura|umidade|clima|calor|sensor|leitura|graus/],
  ["mercado", /preco|mercado|demanda|cotacao|venda|vender/],
  ["ajuda", /\b(ajuda|oi|ola|bom dia|boa tarde|boa noite)\b|o que voce|como funciona/],
];

function normalizar(texto: string): string {
  return texto.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

function responderClima(ctx: ChatContext): string {
  const partes: string[] = [];
  if (ctx.escopo !== "agregado") {
    const comLeitura = ctx.sensores.filter((s) => s.temperatura !== null && s.umidade !== null);
    for (const s of comLeitura.slice(0, 3)) {
      partes.push(
        `Sensor ${s.identificador} (talhão ${s.talhao}): ${numero(s.temperatura)} °C e ${numero(s.umidade, 0)}% de umidade, em ${dataHora(s.timestamp)}.`,
      );
    }
  }
  const c = ctx.clima24h;
  if (c) {
    partes.push(
      `Nas últimas 24 horas (${c.leituras} leituras): temperatura média de ${numero(c.temperaturaMedia)} °C e umidade média de ${numero(c.umidadeMedia, 0)}%.`,
    );
  }
  if (partes.length === 0) return "Ainda não há leituras de clima registradas para a sua conta.";
  if (ctx.escopo === "agregado") partes.push("O seu perfil mostra apenas médias gerais, sem detalhes de sensores.");
  return partes.join("\n");
}

function responderAlertas(ctx: ChatContext): string {
  if (ctx.escopo === "agregado") return "O seu perfil não tem acesso aos alertas.";
  if (ctx.alertas.length === 0) return "Nenhum alerta registrado no momento.";
  const linhas = ctx.alertas
    .slice(0, 3)
    .map((a) => `- [${a.nivel}] ${a.mensagem} (talhão ${a.talhao}, ${dataHora(a.criadoEm)})`);
  return `Alertas mais recentes:\n${linhas.join("\n")}`;
}

function responderPrevisoes(ctx: ChatContext): string {
  if (ctx.escopo === "agregado") return "O seu perfil não tem acesso às previsões por talhão.";
  if (ctx.previsoes.length === 0) return "Não há previsões registradas para as suas propriedades.";
  const linhas = ctx.previsoes.slice(0, 3).map((p) => {
    const conf = p.confianca === null ? "" : ` (confiança ${numero(p.confianca, 2)})`;
    return `- ${p.tipo}, talhão ${p.talhao}: de ${dataCurta(p.dataInicio)} a ${dataCurta(p.dataFim)}${conf}`;
  });
  return `Próximas previsões:\n${linhas.join("\n")}`;
}

function responderMercado(ctx: ChatContext): string {
  if (ctx.mercado.length === 0) return "Não há dados de mercado da uva registrados nos últimos dias.";
  const linhas = ctx.mercado.slice(0, 3).map((m) => {
    const unidade = m.unidadePreco ? ` por ${m.unidadePreco}` : "";
    const demanda = m.demanda ? `, demanda ${m.demanda}` : "";
    return `- ${dataCurta(m.data)}: preço ${numero(m.preco, 2)}${unidade}${demanda}`;
  });
  return `Mercado da uva (mais recentes):\n${linhas.join("\n")}`;
}

function responderAjuda(): string {
  const exemplos = PERGUNTAS_SUGERIDAS.map((p) => `- ${p}`).join("\n");
  return `Posso responder sobre os dados do ValeSense. Tente perguntar:\n${exemplos}`;
}

export function responderPorRegras(mensagem: string, ctx: ChatContext): string {
  const texto = normalizar(mensagem);
  const intencao = INTENCOES.find(([, regra]) => regra.test(texto))?.[0];

  switch (intencao) {
    case "alertas":
      return responderAlertas(ctx);
    case "previsoes":
      return responderPrevisoes(ctx);
    case "clima":
      return responderClima(ctx);
    case "mercado":
      return responderMercado(ctx);
    case "ajuda":
      return responderAjuda();
    default:
      return `Não entendi a pergunta.\n${responderAjuda()}`;
  }
}
