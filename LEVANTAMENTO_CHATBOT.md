# Levantamento para implementação do chatbot - ValeSense

## Arquivos solicitados

### prisma/schema.prisma

```text
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Usuario {
  id                 String              @id @default(uuid())
  nome               String
  email              String              @unique
  cpf                String?             @unique
  senha              String
  perfil             String
  status             String              @default("ATIVO")
  /// Campos do segundo fator, adicionados para revisao antes de aplicar no banco.
  otpAtivo           Boolean             @default(false) @map("otp_ativo")
  otpSegredoCifrado  String?             @map("otp_segredo_cifrado")
  otpUltimoPasso     Int?                @map("otp_ultimo_passo")
  propriedades       Propriedade[]
  tokens             TokenRecuperacao[]
  notificacoes       Notificacao[]
  configuracoes      Configuracao[]
  logsAcesso         LogAcesso[]
  codigosRecuperacao CodigoRecuperacao[]

  @@map("usuario")
}

model Propriedade {
  id          String   @id @default(uuid())
  usuarioId   String   @map("usuario_id")
  nome        String
  areaTotal   Float    @map("area_total")
  localizacao String
  unidadeArea String   @map("unidade_area")
  usuario     Usuario  @relation(fields: [usuarioId], references: [id], onDelete: Cascade)
  talhoes     Talhao[]

  @@map("propriedade")
}

model Talhao {
  id            String      @id @default(uuid())
  propriedadeId String      @map("propriedade_id")
  nome          String
  area          Float
  unidadeArea   String      @map("unidade_area")
  status        String      @default("ATIVO")
  propriedade   Propriedade @relation(fields: [propriedadeId], references: [id], onDelete: Cascade)
  sensores      Sensor[]
  previsoes     Previsao[]

  @@map("talhao")
}

model Sensor {
  id              String             @id @default(uuid())
  talhaoId        String             @map("talhao_id")
  identificador   String             @unique
  canalThingSpeak String?            @map("canal_thingspeak")
  status          String             @default("ATIVO")
  talhao          Talhao             @relation(fields: [talhaoId], references: [id], onDelete: Cascade)
  leituras        LeituraClimatica[]

  @@map("sensor")
}

model LeituraClimatica {
  id          String   @id @default(uuid())
  sensorId    String   @map("sensor_id")
  temperatura Float
  umidade     Float
  dataHora    DateTime @map("data_hora")
  sensor      Sensor   @relation(fields: [sensorId], references: [id], onDelete: Cascade)

  @@index([dataHora])
  @@map("leitura_climatica")
}

model DadoMercado {
  id             String   @id @default(uuid())
  produto        String
  dataReferencia DateTime @map("data_referencia")
  preco          Float
  demanda        String?
  unidadePreco   String?  @map("unidade_preco")

  @@index([produto, dataReferencia])
  @@map("dado_mercado")
}

model Previsao {
  id         String   @id @default(uuid())
  talhaoId   String   @map("talhao_id")
  tipo       String
  dataInicio DateTime @map("data_inicio")
  dataFim    DateTime @map("data_fim")
  geradaEm   DateTime @default(now()) @map("gerada_em")
  confianca  Float?
  talhao     Talhao   @relation(fields: [talhaoId], references: [id], onDelete: Cascade)
  alertas    Alerta[]

  @@map("previsao")
}

model Alerta {
  id           String        @id @default(uuid())
  previsaoId   String        @map("previsao_id")
  tipo         String
  mensagem     String
  nivel        String
  status       String        @default("PENDENTE")
  criadoEm     DateTime      @default(now()) @map("criado_em")
  previsao     Previsao      @relation(fields: [previsaoId], references: [id], onDelete: Cascade)
  notificacoes Notificacao[]

  @@map("alerta")
}

model Notificacao {
  id        String   @id @default(uuid())
  usuarioId String   @map("usuario_id")
  alertaId  String   @map("alerta_id")
  titulo    String
  mensagem  String
  lida      Boolean  @default(false)
  criadaEm  DateTime @default(now()) @map("criada_em")
  usuario   Usuario  @relation(fields: [usuarioId], references: [id], onDelete: Cascade)
  alerta    Alerta   @relation(fields: [alertaId], references: [id], onDelete: Cascade)

  @@map("notificacao")
}

model Configuracao {
  id           String   @id @default(uuid())
  usuarioId    String   @map("usuario_id")
  chave        String
  valor        String?
  atualizadoEm DateTime @default(now()) @map("atualizado_em")
  usuario      Usuario  @relation(fields: [usuarioId], references: [id], onDelete: Cascade)

  @@unique([usuarioId, chave], map: "uq_configuracao_usuario_chave")
  @@map("configuracao")
}

model TokenRecuperacao {
  id        String   @id @default(uuid())
  usuarioId String   @map("usuario_id")
  tokenHash String   @unique @map("token_hash")
  expiracao DateTime
  usuario   Usuario  @relation(fields: [usuarioId], references: [id], onDelete: Cascade)

  @@index([usuarioId])
  @@map("token_recuperacao")
}

model LogAcesso {
  id         String   @id @default(uuid())
  usuarioId  String?  @map("usuario_id")
  acao       String
  enderecoIp String?  @map("endereco_ip")
  userAgent  String?  @map("user_agent")
  resultado  String
  dataHora   DateTime @default(now()) @map("data_hora")
  usuario    Usuario? @relation(fields: [usuarioId], references: [id], onDelete: SetNull)

  @@index([dataHora])
  @@map("log_acesso")
}

/// Codigos OTP de recuperacao armazenados somente como hash.
model CodigoRecuperacao {
  id         String    @id @default(uuid())
  usuarioId  String    @map("usuario_id")
  codigoHash String    @map("codigo_hash")
  usadoEm    DateTime? @map("usado_em")
  criadoEm   DateTime  @default(now()) @map("criado_em")
  usuario    Usuario   @relation(fields: [usuarioId], references: [id], onDelete: Cascade)

  @@index([usuarioId])
  @@map("codigo_recuperacao")
}

```

### src/lib/ownership.ts

```text
import type { UserRole } from "../modules/auth/auth.types.js";

export type OwnedResource = "sensor" | "talhao";

export type OwnershipUser = {
  id: string;
  role: UserRole;
};

export type OwnershipRepository = {
  findOwnerId(resource: OwnedResource, resourceId: string): Promise<string | null>;
};

export type OwnershipLogger = {
  blocked(input: {
    control: "IDOR";
    reason: string;
    userId: string;
    ip: string;
    resource: string;
  }): void;
  adminAccess(input: {
    control: "IDOR";
    userId: string;
    ip: string;
    resource: string;
  }): void;
};

export class ResourceNotFoundError extends Error {
  readonly statusCode = 404;

  constructor() {
    super("Recurso não encontrado");
    this.name = "ResourceNotFoundError";
  }
}

export function createOwnershipChecker(
  repository: OwnershipRepository,
  logger: OwnershipLogger,
) {
  return async function assertCanAccessResource(
    user: OwnershipUser,
    resource: OwnedResource,
    resourceId: string,
    ip: string,
  ): Promise<void> {
    const ownerId = await repository.findOwnerId(resource, resourceId);
    const resourceName = `${resource}:${resourceId}`;

    if (ownerId === null) {
      logger.blocked({
        control: "IDOR",
        reason: "nao_encontrado",
        userId: user.id,
        ip,
        resource: resourceName,
      });
      throw new ResourceNotFoundError();
    }

    if (user.role === "ADMIN") {
      logger.adminAccess({
        control: "IDOR",
        userId: user.id,
        ip,
        resource: resourceName,
      });
      return;
    }

    if (ownerId !== user.id) {
      logger.blocked({
        control: "IDOR",
        reason: "proprietario_diferente",
        userId: user.id,
        ip,
        resource: resourceName,
      });
      throw new ResourceNotFoundError();
    }
  };
}

```

### src/lib/ownership-prisma.ts

```text
import { prisma } from "./prisma.js";
import { createOwnershipChecker } from "./ownership.js";
import { logSecurityAdminAccess, logSecurityBlocked } from "./security-log.js";

const ownershipChecker = createOwnershipChecker({
  async findOwnerId(resource, resourceId) {
    if (resource === "sensor") {
      const sensor = await prisma.sensor.findUnique({
        where: { id: resourceId },
        select: { talhao: { select: { propriedade: { select: { usuarioId: true } } } } },
      });
      return sensor?.talhao.propriedade.usuarioId ?? null;
    }

    const plot = await prisma.talhao.findUnique({
      where: { id: resourceId },
      select: { propriedade: { select: { usuarioId: true } } },
    });
    return plot?.propriedade.usuarioId ?? null;
  },
}, {
  blocked: logSecurityBlocked,
  adminAccess: logSecurityAdminAccess,
});

export function assertCanAccessResource(
  user: { id: string; role: "ADMIN" | "ANALISTA" | "PRODUTOR_EXPORTADOR" },
  resource: "sensor" | "talhao",
  resourceId: string,
  ip: string,
): Promise<void> {
  return ownershipChecker(user, resource, resourceId, ip);
}

```

### src/modules/weather-data/weather-data.routes.ts

```text
import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { idSchema } from "../../lib/ids.js";
import { prisma } from "../../lib/prisma.js";
import { assertCanAccessResource } from "../../lib/ownership-prisma.js";
import { logSecurityAdminAccess } from "../../lib/security-log.js";

const querySchema = z.object({
  horas: z.coerce.number().int().min(1).max(8760).optional(),
  dias: z.coerce.number().int().min(1).max(365).optional(),
  sensorId: idSchema.optional(),
});

export const weatherDataRouter = Router();

weatherDataRouter.get("/", authenticate, async (request, response, next) => {
  try {
    const { horas, dias, sensorId } = querySchema.parse(request.query);
    if (sensorId) {
      await assertCanAccessResource(request.user!, "sensor", sensorId, request.ip ?? "desconhecido");
    } else if (request.user!.role === "ADMIN") {
      logSecurityAdminAccess({
        control: "IDOR",
        userId: request.user!.id,
        ip: request.ip ?? "desconhecido",
        resource: "leituras:*",
      });
    }
    const periodoHoras = horas ?? (dias ?? 1) * 24;
    const inicio = new Date(Date.now() - periodoHoras * 60 * 60 * 1000);
    const readings = await prisma.leituraClimatica.findMany({
      where: {
        dataHora: { gte: inicio },
        ...(sensorId && { sensorId }),
        ...(request.user!.role !== "ADMIN" && {
          sensor: { talhao: { propriedade: { usuarioId: request.user!.id } } },
        }),
      },
      orderBy: { dataHora: "desc" },
      take: 1000,
      include: {
        sensor: {
          select: {
            id: true,
            identificador: true,
            status: true,
            canalThingSpeak: true,
            talhao: { select: { id: true, nome: true } },
          },
        },
      },
    });

    return response.status(200).json({
      data: readings.reverse().map((reading) => ({
        id: reading.id,
        temperatura: Number(reading.temperatura),
        umidade: Number(reading.umidade),
        timestamp: reading.dataHora.toISOString(),
        sensor: {
          id: reading.sensor.id,
          identificador: reading.sensor.identificador,
          status: reading.sensor.status,
          canalThingSpeak: reading.sensor.canalThingSpeak,
          talhao: reading.sensor.talhao,
        },
      })),
      source: "database",
      periodHours: periodoHoras,
    });
  } catch (error) {
    next(error);
  }
});

```

### src/modules/forecasts/forecasts.routes.ts

```text
import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { prisma } from "../../lib/prisma.js";
import { logSecurityAdminAccess } from "../../lib/security-log.js";

export const forecastsRouter = Router();

forecastsRouter.get("/alerts", authenticate, async (request, response, next) => {
  try {
    if (request.user!.role !== "ADMIN" && request.user!.role !== "PRODUTOR_EXPORTADOR") {
      return response.status(403).json({ error: "Acesso não autorizado" });
    }
    if (request.user!.role === "ADMIN") {
      logSecurityAdminAccess({
        control: "IDOR",
        userId: request.user!.id,
        ip: request.ip ?? "desconhecido",
        resource: "alertas:*",
      });
    }
    const alerts = await prisma.alerta.findMany({
      where: request.user!.role === "PRODUTOR_EXPORTADOR"
        ? { previsao: { talhao: { propriedade: { usuarioId: request.user!.id } } } }
        : undefined,
      orderBy: { criadoEm: "desc" },
      take: 100,
      include: {
        previsao: {
          select: {
            tipo: true,
            dataInicio: true,
            dataFim: true,
            talhao: {
              select: {
                id: true,
                nome: true,
                propriedade: { select: { nome: true } },
              },
            },
          },
        },
      },
    });

    return response.status(200).json({
      data: alerts.map((alert) => ({
        id: alert.id,
        tipo: alert.tipo,
        mensagem: alert.mensagem,
        nivel: alert.nivel,
        status: alert.status,
        criadoEm: alert.criadoEm.toISOString(),
        previsao: {
          tipo: alert.previsao.tipo,
          dataInicio: alert.previsao.dataInicio.toISOString().slice(0, 10),
          dataFim: alert.previsao.dataFim.toISOString().slice(0, 10),
          talhao: alert.previsao.talhao,
        },
      })),
    });
  } catch (error) {
    next(error);
  }
});

forecastsRouter.get("/", authenticate, async (request, response, next) => {
  try {
    const hoje = new Date();
    const inicioHoje = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate()));
    if (request.user!.role === "ADMIN") {
      logSecurityAdminAccess({
        control: "IDOR",
        userId: request.user!.id,
        ip: request.ip ?? "desconhecido",
        resource: "previsoes:*",
      });
    }
    const forecasts = await prisma.previsao.findMany({
      where: {
        dataFim: { gte: inicioHoje },
        ...(request.user!.role !== "ADMIN" && {
          talhao: { propriedade: { usuarioId: request.user!.id } },
        }),
      },
      orderBy: { dataInicio: "asc" },
      take: 100,
      include: {
        talhao: {
          select: {
            id: true,
            nome: true,
            propriedade: { select: { nome: true } },
          },
        },
      },
    });

    return response.status(200).json({
      data: forecasts.map((forecast) => ({
        id: forecast.id,
        tipo: forecast.tipo,
        dataInicio: forecast.dataInicio.toISOString().slice(0, 10),
        dataFim: forecast.dataFim.toISOString().slice(0, 10),
        confianca: forecast.confianca === null ? null : Number(forecast.confianca),
        talhao: forecast.talhao,
      })),
    });
  } catch (error) {
    next(error);
  }
});

```

### src/modules/market-data/market-data.routes.ts

```text
import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { prisma } from "../../lib/prisma.js";

const querySchema = z.object({
  dias: z.coerce.number().int().min(1).max(365).default(7),
  produto: z.string().trim().min(1).max(100).optional(),
});

export const marketDataRouter = Router();

marketDataRouter.get("/", authenticate, async (request, response, next) => {
  try {
    const { dias, produto } = querySchema.parse(request.query);
    const agora = new Date();
    const inicio = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate()));
    inicio.setUTCDate(inicio.getUTCDate() - dias + 1);

    const entries = await prisma.dadoMercado.findMany({
      where: {
        dataReferencia: { gte: inicio },
        ...(produto && { produto: { contains: produto, mode: "insensitive" } }),
      },
      orderBy: [{ dataReferencia: "desc" }, { produto: "asc" }],
      take: 1000,
    });

    return response.status(200).json({
      data: entries.map((entry) => ({
        id: entry.id,
        produto: entry.produto,
        preco: Number(entry.preco),
        unidadePreco: entry.unidadePreco,
        demanda: entry.demanda,
        data: entry.dataReferencia.toISOString().slice(0, 10),
      })),
      source: "database",
      periodDays: dias,
    });
  } catch (error) {
    next(error);
  }
});

```

### src/modules/sensors/sensors.routes.ts

```text
import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { idSchema } from "../../lib/ids.js";
import { prisma } from "../../lib/prisma.js";
import { assertCanAccessResource } from "../../lib/ownership-prisma.js";
import { logSecurityAdminAccess, logSecurityBlocked } from "../../lib/security-log.js";
import { recordAccess } from "../access-log/access-log.js";

const sensorStatusSchema = z.object({
  status: z.enum(["ATIVO", "INATIVO", "MANUTENCAO"]),
});

const createSensorSchema = z.object({
  talhaoId: idSchema,
  identificador: z.string().trim().min(1).max(50),
  canalThingSpeak: z.string().trim().max(50).optional(),
});

const commandSchema = z.object({
  comando: z.enum(["LIGAR", "DESLIGAR"]),
});

export const sensorsRouter = Router();
sensorsRouter.use(authenticate);

sensorsRouter.get("/plots", async (request, response, next) => {
  try {
    if (request.user!.role !== "ADMIN" && request.user!.role !== "PRODUTOR_EXPORTADOR") {
      return response.status(403).json({ error: "Acesso não autorizado" });
    }
    if (request.user!.role === "ADMIN") {
      logSecurityAdminAccess({
        control: "IDOR",
        userId: request.user!.id,
        ip: request.ip ?? "desconhecido",
        resource: "talhoes:*",
      });
    }
    const plots = await prisma.talhao.findMany({
      where: request.user!.role === "PRODUTOR_EXPORTADOR"
        ? { propriedade: { usuarioId: request.user!.id } }
        : undefined,
      orderBy: { nome: "asc" },
      select: {
        id: true,
        nome: true,
        area: true,
        unidadeArea: true,
        propriedade: { select: { nome: true } },
      },
    });
    return response.status(200).json({ data: plots });
  } catch (error) {
    next(error);
  }
});

sensorsRouter.get("/", async (request, response, next) => {
  try {
    if (request.user!.role === "ADMIN") {
      logSecurityAdminAccess({
        control: "IDOR",
        userId: request.user!.id,
        ip: request.ip ?? "desconhecido",
        resource: "sensores:*",
      });
    }
    const sensors = await prisma.sensor.findMany({
      where: request.user!.role !== "ADMIN"
        ? { talhao: { propriedade: { usuarioId: request.user!.id } } }
        : undefined,
      orderBy: { identificador: "asc" },
      include: {
        talhao: {
          select: {
            id: true,
            nome: true,
            propriedade: { select: { nome: true } },
          },
        },
        leituras: { orderBy: { dataHora: "desc" }, take: 1 },
      },
    });
    return response.status(200).json({
      data: sensors.map((sensor) => ({
        id: sensor.id,
        identificador: sensor.identificador,
        status: sensor.status,
        canalThingSpeak: sensor.canalThingSpeak,
        talhao: sensor.talhao,
        ultimaLeitura: sensor.leituras[0]
          ? {
              temperatura: Number(sensor.leituras[0].temperatura),
              umidade: Number(sensor.leituras[0].umidade),
              timestamp: sensor.leituras[0].dataHora.toISOString(),
            }
          : null,
      })),
    });
  } catch (error) {
    next(error);
  }
});

sensorsRouter.post("/", authorize("ADMIN", "PRODUTOR_EXPORTADOR"), async (request, response, next) => {
  try {
    const input = createSensorSchema.parse(request.body);
    await assertCanAccessResource(request.user!, "talhao", input.talhaoId, request.ip ?? "desconhecido");
    const sensor = await prisma.sensor.create({
      data: {
        talhaoId: input.talhaoId,
        identificador: input.identificador,
        canalThingSpeak: input.canalThingSpeak || null,
      },
    });
    await recordAccess(request, request.user!.id, "SENSOR", "SUCESSO");
    return response.status(201).json({ sensor });
  } catch (error) {
    next(error);
  }
});

sensorsRouter.patch("/:id/status", authorize("ADMIN", "PRODUTOR_EXPORTADOR"), async (request, response, next) => {
  try {
    const id = idSchema.parse(request.params.id);
    const { status } = sensorStatusSchema.parse(request.body);
    await assertCanAccessResource(request.user!, "sensor", id, request.ip ?? "desconhecido");
    const result = await prisma.sensor.updateMany({ where: { id }, data: { status } });
    if (!result.count) {
      logSecurityBlocked({
        control: "IDOR",
        reason: "recurso_removido",
        userId: request.user!.id,
        ip: request.ip ?? "desconhecido",
        resource: `sensor:${id}`,
      });
      return response.status(404).json({ error: "Recurso não encontrado" });
    }
    const sensor = await prisma.sensor.findUnique({ where: { id } });
    await recordAccess(request, request.user!.id, "SENSOR", "SUCESSO");
    return response.status(200).json({ sensor });
  } catch (error) {
    next(error);
  }
});

sensorsRouter.post("/:id/comandos", async (request, response, next) => {
  try {
    const id = idSchema.parse(request.params.id);
    const { comando } = commandSchema.parse(request.body);
    await assertCanAccessResource(request.user!, "sensor", id, request.ip ?? "desconhecido");
    const status = comando === "LIGAR" ? "ATIVO" : "INATIVO";
    const result = await prisma.sensor.updateMany({ where: { id }, data: { status } });
    if (!result.count) {
      logSecurityBlocked({
        control: "IDOR",
        reason: "recurso_removido",
        userId: request.user!.id,
        ip: request.ip ?? "desconhecido",
        resource: `sensor:${id}`,
      });
      return response.status(404).json({ error: "Recurso não encontrado" });
    }
    const sensor = await prisma.sensor.findUnique({ where: { id } });
    await recordAccess(request, request.user!.id, "SENSOR", "SUCESSO");
    return response.status(200).json({ message: "Comando registrado", sensor });
  } catch (error) {
    next(error);
  }
});

```

### src/middleware/authenticate.ts

```text
import type { NextFunction, Request, Response } from "express";
import { logSecurityBlocked } from "../lib/security-log.js";
import { verifyToken } from "../modules/auth/token.js";
import { userRepository } from "../modules/auth/user.repository.js";

export async function authenticate(request: Request, response: Response, next: NextFunction) {
  const authorization = request.header("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return response.status(401).json({ error: "Token de autenticação ausente" });
  }

  let payload: ReturnType<typeof verifyToken>;
  try {
    payload = verifyToken(authorization.slice(7));
  } catch {
    return response.status(401).json({ error: "Token de autenticação inválido ou expirado" });
  }

  if (payload.purpose === "otp") {
    logSecurityBlocked({
      control: "OTP",
      reason: "desafio_usado_como_sessao",
      userId: payload.sub,
      ip: request.ip ?? "desconhecido",
      resource: "sessao",
    });
    return response.status(401).json({ error: "Token de autenticação inválido ou expirado" });
  }

  try {
    const user = await userRepository.findById(payload.sub);
    if (!user || user.status !== "ACTIVE") {
      return response.status(401).json({ error: "Usuário não encontrado ou inativo" });
    }
    request.user = { id: user.id, email: user.email, role: user.role };
    return next();
  } catch (error) {
    return next(error);
  }
}

```

### src/middleware/authorize.ts

```text
import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "../modules/auth/auth.types.js";

export function authorize(...roles: UserRole[]) {
  return (request: Request, response: Response, next: NextFunction) => {
    if (!request.user || !roles.includes(request.user.role)) {
      return response.status(403).json({ error: "Você não possui permissão para esta ação" });
    }
    return next();
  };
}

```

### src/types/express.d.ts

```text
import type { UserRole } from "../modules/auth/auth.types.ts";

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: UserRole; email: string };
      otpChallengeUserId?: string;
      loginSessionIssued?: boolean;
    }
  }
}

export {};

```

### src/middleware/rate-limit.ts

```text
import type { Request } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";

const message = { error: "Muitas tentativas. Tente novamente em alguns minutos." };
const emailSchema = z.string().trim().email();

function getNormalizedEmail(request: Request) {
  const email = request.body?.email;
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

const limiterOptions = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message,
};

export function createAuthIpLimiters() {
  return {
    register: rateLimit({ ...limiterOptions, limit: 10 }),
    login: rateLimit({
      ...limiterOptions,
      limit: 10,
      skipSuccessfulRequests: true,
      requestWasSuccessful: (request, response) => response.statusCode < 400 && request.loginSessionIssued === true,
    }),
    forgotPassword: rateLimit({ ...limiterOptions, limit: 10 }),
    resetPassword: rateLimit({ ...limiterOptions, limit: 10 }),
  };
}

const authIpLimiters = createAuthIpLimiters();

export const registerIpLimiter = authIpLimiters.register;
export const loginIpLimiter = authIpLimiters.login;
export const forgotPasswordIpLimiter = authIpLimiters.forgotPassword;
export const resetPasswordIpLimiter = authIpLimiters.resetPassword;

export const loginAccountLimiter = rateLimit({
  ...limiterOptions,
  limit: 5,
  skipSuccessfulRequests: true,
  skip: (request) => !emailSchema.safeParse(getNormalizedEmail(request)).success,
  keyGenerator: getNormalizedEmail,
});

export const otpIpLimiter = rateLimit({
  ...limiterOptions,
  limit: 20,
  skipSuccessfulRequests: true,
});

export const otpUserLimiter = rateLimit({
  ...limiterOptions,
  limit: 5,
  skipSuccessfulRequests: true,
  keyGenerator: (request) => request.otpChallengeUserId ?? request.user?.id ?? "sem-usuario",
});

```

### src/app.ts

```text
import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { forecastsRouter } from "./modules/forecasts/forecasts.routes.js";
import { marketDataRouter } from "./modules/market-data/market-data.routes.js";
import { sensorsRouter } from "./modules/sensors/sensors.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";
import { weatherDataRouter } from "./modules/weather-data/weather-data.routes.js";
import { prisma } from "./lib/prisma.js";

export const app = express();
app.set("trust proxy", env.TRUST_PROXY);
const allowedOrigins = new Set(env.CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean));
app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || allowedOrigins.has(origin));
  },
}));
app.use(express.json());

app.get("/health", async (_request, response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return response.status(200).json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Banco de dados indisponível durante a verificação de saúde:", error);
    return response.status(503).json({ status: "error", database: "unavailable" });
  }
});
app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/forecasts", forecastsRouter);
app.use("/api/market-data", marketDataRouter);
app.use("/api/sensors", sensorsRouter);
app.use("/api/weather-data", weatherDataRouter);
app.use(errorHandler);

```

### src/config/env.ts

```text
import "dotenv/config";
import { z } from "zod";

export const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3333),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  CORS_ORIGIN: z.string().min(1).default("http://localhost:5173,http://localhost:5500,http://127.0.0.1:5500"),
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
  MISSION_CODE: z.preprocess(
    (value) => value === "" ? undefined : value,
    z.string().regex(/^[A-Z0-9]{6}$/, "MISSION_CODE deve ter seis caracteres alfanuméricos maiúsculos").optional(),
  ),
  OTP_STORE: z.enum(["memory", "prisma"]).default("prisma"),
  OTP_ISSUER: z.string().min(1).default("ValeSense"),
  OTP_WINDOW: z.coerce.number().int().min(0).max(5).default(1),
  OTP_ENCRYPTION_KEY: z.string().min(1, "OTP_ENCRYPTION_KEY é obrigatória"),
  OTP_CHALLENGE_EXPIRES_SECONDS: z.coerce.number().int().min(30).max(900).default(300),
  OTP_RECOVERY_CODES_COUNT: z.coerce.number().int().min(1).max(20).default(10),
  DATABASE_URL: z.string().min(1, "DATABASE_URL é obrigatória"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET deve ter pelo menos 16 caracteres"),
  JWT_EXPIRES_IN: z.string().default("8h"),
  PASSWORD_RESET_EXPIRES_MINUTES: z.coerce.number().int().min(5).max(60).default(15),
  DEV_LOG_RESET_LINK: z.enum(["true", "false"]).transform((value) => value === "true").default("false"),
  ADMIN_NAME: z.string().min(2).optional(),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Variáveis de ambiente inválidas:", parsed.error.flatten().fieldErrors);
  throw new Error("Configuração de ambiente inválida");
}

export const env = parsed.data;

```

### src/lib/prisma.ts

```text
import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();
```

### src/lib/security-log.ts

```text
import { env } from "../config/env.js";

const missionCode = env.MISSION_CODE ?? "SEM-CODIGO";

if (!env.MISSION_CODE) {
  console.warn("[SEGURANCA][SEM-CODIGO] MISSION_CODE nao configurado.");
}

function safeLogValue(value: string): string {
  return value.replace(/[\r\n]/g, "_").slice(0, 160);
}

export function logSecurityBlocked(input: {
  control: "IDOR" | "OTP";
  reason: string;
  userId: string;
  ip: string;
  resource: string;
}): void {
  console.warn(
    `[SEGURANCA][${missionCode}] ${input.control} bloqueado: motivo=${safeLogValue(input.reason)} usuario=${safeLogValue(input.userId)} ip=${safeLogValue(input.ip)} recurso=${safeLogValue(input.resource)}`,
  );
}

export function logSecurityAdminAccess(input: {
  control: "IDOR" | "OTP";
  userId: string;
  ip: string;
  resource: string;
}): void {
  console.info(
    `[SEGURANCA][${missionCode}] ${input.control} acesso-admin: usuario=${safeLogValue(input.userId)} ip=${safeLogValue(input.ip)} recurso=${safeLogValue(input.resource)}`,
  );
}

```

### package.json

```text
{
  "name": "valesense-backend",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "check": "tsc --noEmit",
    "test": "tsx --test tests/ownership.test.ts tests/otp.test.ts",
    "db:validate": "prisma validate",
    "db:generate": "prisma generate",
    "db:migrate:dev": "prisma migrate dev",
    "db:migrate:deploy": "prisma migrate deploy",
    "db:migrate:status": "prisma migrate status"
  },
  "dependencies": {
    "@prisma/client": "^6.5.0",
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.5",
    "dotenv": "^16.4.7",
    "express": "^5.1.0",
    "express-rate-limit": "^8.7.3",
    "jsonwebtoken": "^9.0.2",
    "otplib": "^13.6.0",
    "qrcode": "^1.5.4",
    "zod": "^3.24.2"
  },
  "devDependencies": {
    "@types/bcryptjs": "^2.4.6",
    "@types/cors": "^2.8.17",
    "@types/express": "^5.0.1",
    "@types/jsonwebtoken": "^9.0.9",
    "@types/node": "^22.13.10",
    "@types/qrcode": "^1.5.6",
    "prisma": "^6.5.0",
    "tsx": "^4.19.3",
    "typescript": "^5.7.3"
  }
}

```

### tsconfig.json

```text
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  },
  "include": ["src/**/*.ts"]
}

```

## Respostas da seção 4

1. **Executor de testes e localização:** o projeto usa `node:test`, por meio de `tsx --test`, conforme o script `test` do `package.json`. Os testes ficam em `tests/ownership.test.ts` e `tests/otp.test.ts`.

2. **Dados visíveis pelo `ANALISTA`:** atualmente o `ANALISTA` não é tratado como ADMIN nem PRODUTOR_EXPORTADOR na maioria das listagens. Portanto:
   - `/api/sensors` recebe todos os sensores, pois o filtro relacional é aplicado somente quando o papel não é `ADMIN`;
   - `/api/weather-data` sem `sensorId` recebe todas as leituras, pois o filtro por usuário é aplicado somente a não-admin;
   - `/api/weather-data?sensorId=...` chama a checagem de propriedade e, como o papel não é `ADMIN`, exige que o talhão/sensor pertença ao usuário, com 404 uniforme para terceiro ou inexistente;
   - `/api/forecasts` recebe todas as previsões futuras, pois o filtro por usuário é aplicado somente a não-admin;
   - `/api/forecasts/alerts` retorna `403` ao `ANALISTA`, pois a rota permite apenas `ADMIN` e `PRODUTOR_EXPORTADOR`;
   - `ADMIN` recebe dados globais nas listagens e tem acesso administrativo registrado; `PRODUTOR_EXPORTADOR` recebe apenas dados ligados às suas propriedades.

3. **Chamadas do front e autenticação:** não há código de front-end dentro deste workspace. A API é servida em `http://localhost:<PORT>`, cujo padrão é `http://localhost:3333` (`PORT=3333`). Os testes HTTP usam `Authorization: Bearer <token>` e `Content-Type: application/json`. O CORS aceita `http://localhost:5173`, `http://localhost:5500` e `http://127.0.0.1:5500` por padrão.

4. **Convenção dos módulos e erros:** os módulos ficam em `src/modules/<nome>/<nome>.routes.ts`, com auxiliares em `src/lib/`, middlewares em `src/middleware/` e tipos globais em `src/types/`. O formato padrão é `{ error: "mensagem" }`. Entradas Zod inválidas retornam `400` com `{ error: "Dados de entrada inválidos", details: ... }`; recursos negados/404 uniformes retornam `404` com `{ error: "Recurso não encontrado" }`; erros não tratados retornam `500` com `{ error: "Erro interno do servidor" }`; autenticação falha retorna `401`; autorização falha retorna `403`.

5. **Script de dados de exemplo:** existe `seguranca/testes/dados-exemplo.mjs`, mas ele apenas lê e imprime `seguranca/testes/dados-exemplo.json`; não cria ou grava registros no banco. O JSON contém dados sintéticos de dois usuários produtores, um administrador, duas propriedades, dois talhões e dois sensores. Ele não contém registros de `LeituraClimatica`, `Previsao`, `Alerta` ou `DadoMercado`. Há também o seed opcional de administrador inicial em `src/modules/auth/user.repository.ts`, acionado pelas variáveis `ADMIN_NAME`, `ADMIN_EMAIL` e `ADMIN_PASSWORD` no início do servidor; ele cria apenas um usuário administrador, não dados climáticos ou de mercado. Portanto, o chat só terá leitura climática, previsão, alerta e mercado úteis se esses registros já existirem em outro fluxo ou forem adicionados posteriormente.

6. **Versão e `fetch` global:** o Node instalado é v24.14.1. Ele possui `fetch` global e está em uma versão superior a 18.

## Possíveis riscos para o chatbot

- O perfil `ANALISTA` vê todos os sensores em `/api/sensors`, todas as leituras sem `sensorId` em `/api/weather-data` e todas as previsões em `/api/forecasts` no comportamento atual.
- O `ANALISTA` não usa o mesmo filtro do produtor para essas listagens: o filtro só é aplicado a `PRODUTOR_EXPORTADOR`, enquanto `ADMIN` recebe explicitamente acesso global.
- `/api/market-data` é global e não tem filtro por usuário; isso é adequado apenas se esses dados forem públicos por natureza.
- O código futuro do chat deve aplicar o mesmo princípio, mas com filtro obrigatório para o usuário da sessão; não pode confiar em ID enviado na mensagem.
- Não existem hoje registros sintéticos de leitura climática, previsão, alerta ou mercado no fixture disponível.
- Não há implementação atual de `GROQ_API_KEY`, `AI_MODEL`, `AI_BASE_URL` ou `AI_TIMEOUT_MS` em `src/config/env.ts`, nem arquivo `src/modules/chat/llm-client.ts` neste levantamento.
- Risco de vazamento em log ou prompt: não registrar chave nem conteúdo da conversa e manter mensagem/dados como dados não instruções.
- Definir limites explícitos de tamanho da mensagem, quantidade de dados enviada ao modelo, `max_tokens` e timeout antes da implementação da rota.

> Este levantamento é somente leitura. Nenhuma migração, instalação, alteração de código ou chamada ao banco foi realizada.
