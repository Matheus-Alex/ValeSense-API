import type { UserRole } from "../auth/auth.types.js";

export type ChatEscopo = "proprio" | "agregado" | "global";

export type SensorResumo = {
  identificador: string;
  status: string;
  talhao: string;
  propriedade: string;
  temperatura: number | null;
  umidade: number | null;
  timestamp: string | null;
};

export type ResumoClima = {
  leituras: number;
  temperaturaMedia: number | null;
  temperaturaMin: number | null;
  temperaturaMax: number | null;
  umidadeMedia: number | null;
  umidadeMin: number | null;
  umidadeMax: number | null;
};

export type PrevisaoResumo = {
  tipo: string;
  dataInicio: string;
  dataFim: string;
  confianca: number | null;
  talhao: string;
};

export type AlertaResumo = {
  tipo: string;
  nivel: string;
  status: string;
  mensagem: string;
  criadoEm: string;
  talhao: string;
};

export type MercadoResumo = {
  produto: string;
  data: string;
  preco: number;
  unidadePreco: string | null;
  demanda: string | null;
};

export type ChatContext = {
  perfil: UserRole;
  escopo: ChatEscopo;
  geradoEm: string;
  sensores: SensorResumo[];
  clima24h: ResumoClima | null;
  previsoes: PrevisaoResumo[];
  alertas: AlertaResumo[];
  mercado: MercadoResumo[];
};
