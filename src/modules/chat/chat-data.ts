import { prisma } from "../../lib/prisma.js";
import { logSecurityAdminAccess } from "../../lib/security-log.js";
import type { UserRole } from "../auth/auth.types.js";
import type { ChatContext, ChatEscopo, ResumoClima } from "./chat-types.js";

export type ChatUser = { id: string; role: UserRole };

const DIA_MS = 24 * 60 * 60 * 1000;

function escopoDe(role: UserRole): ChatEscopo {
  if (role === "ADMIN") return "global";
  if (role === "PRODUTOR_EXPORTADOR") return "proprio";
  return "agregado";
}

export async function loadChatContext(user: ChatUser, ip: string): Promise<ChatContext> {
  const escopo = escopoDe(user.role);
  const individual = escopo !== "agregado";

  const agora = new Date();
  const inicio24h = new Date(agora.getTime() - DIA_MS);
  const inicioHoje = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate()));
  const inicioMercado = new Date(inicioHoje.getTime() - 6 * DIA_MS);

  const filtroDono = escopo === "proprio" ? { talhao: { propriedade: { usuarioId: user.id } } } : {};

  if (escopo === "global") {
    logSecurityAdminAccess({ control: "IDOR", userId: user.id, ip, resource: "chat:*" });
  }

  const [sensores, clima, previsoes, alertas, mercado] = await Promise.all([
    individual
      ? prisma.sensor.findMany({
          where: filtroDono,
          orderBy: { identificador: "asc" },
          take: 20,
          include: {
            talhao: { select: { nome: true, propriedade: { select: { nome: true } } } },
            leituras: { orderBy: { dataHora: "desc" }, take: 1 },
          },
        })
      : Promise.resolve([]),
    prisma.leituraClimatica.aggregate({
      where: { dataHora: { gte: inicio24h }, sensor: filtroDono },
      _count: true,
      _avg: { temperatura: true, umidade: true },
      _min: { temperatura: true, umidade: true },
      _max: { temperatura: true, umidade: true },
    }),
    individual
      ? prisma.previsao.findMany({
          where: { dataFim: { gte: inicioHoje }, ...filtroDono },
          orderBy: { dataInicio: "asc" },
          take: 5,
          include: { talhao: { select: { nome: true } } },
        })
      : Promise.resolve([]),
    individual
      ? prisma.alerta.findMany({
          where: { previsao: filtroDono },
          orderBy: { criadoEm: "desc" },
          take: 5,
          include: { previsao: { select: { talhao: { select: { nome: true } } } } },
        })
      : Promise.resolve([]),
    prisma.dadoMercado.findMany({
      where: {
        produto: { contains: "uva", mode: "insensitive" },
        dataReferencia: { gte: inicioMercado },
      },
      orderBy: [{ dataReferencia: "desc" }, { produto: "asc" }],
      take: 7,
    }),
  ]);

  const clima24h: ResumoClima | null =
    clima._count === 0
      ? null
      : {
          leituras: clima._count,
          temperaturaMedia: clima._avg.temperatura,
          temperaturaMin: clima._min.temperatura,
          temperaturaMax: clima._max.temperatura,
          umidadeMedia: clima._avg.umidade,
          umidadeMin: clima._min.umidade,
          umidadeMax: clima._max.umidade,
        };

  return {
    perfil: user.role,
    escopo,
    geradoEm: agora.toISOString(),
    sensores: sensores.map((sensor) => {
      const leitura = sensor.leituras[0];
      return {
        identificador: sensor.identificador,
        status: sensor.status,
        talhao: sensor.talhao.nome,
        propriedade: sensor.talhao.propriedade.nome,
        temperatura: leitura ? leitura.temperatura : null,
        umidade: leitura ? leitura.umidade : null,
        timestamp: leitura ? leitura.dataHora.toISOString() : null,
      };
    }),
    clima24h,
    previsoes: previsoes.map((previsao) => ({
      tipo: previsao.tipo,
      dataInicio: previsao.dataInicio.toISOString().slice(0, 10),
      dataFim: previsao.dataFim.toISOString().slice(0, 10),
      confianca: previsao.confianca,
      talhao: previsao.talhao.nome,
    })),
    alertas: alertas.map((alerta) => ({
      tipo: alerta.tipo,
      nivel: alerta.nivel,
      status: alerta.status,
      mensagem: alerta.mensagem,
      criadoEm: alerta.criadoEm.toISOString(),
      talhao: alerta.previsao.talhao.nome,
    })),
    mercado: mercado.map((entrada) => ({
      produto: entrada.produto,
      data: entrada.dataReferencia.toISOString().slice(0, 10),
      preco: entrada.preco,
      unidadePreco: entrada.unidadePreco,
      demanda: entrada.demanda,
    })),
  };
}
