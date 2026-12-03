/**
 * Regras puras da agenda (sem banco, sem relógio escondido): fáceis de testar
 * e as mesmas para o painel e, na fase 2, para o bot.
 */
import { diaDaSemana, instanteLocal, somarMinutos } from "@/shared/utils/datas";
import { contido, sobrepoe, type Intervalo } from "../utils/intervalos";

export type FaixaExpediente = { diaSemana: number; inicio: string; fim: string };

export type Status = "marcado" | "confirmado" | "chegou" | "atendido" | "faltou" | "cancelado";

/** Status que ocupam a agenda (os mesmos da restrição `sem_conflito` do banco). */
export const STATUS_ATIVOS: readonly Status[] = ["marcado", "confirmado", "chegou", "atendido"];

export function ocupaAgenda(status: Status): boolean {
  return STATUS_ATIVOS.includes(status);
}

/**
 * Expediente que vale para o profissional: o dele, se ele tiver algum cadastrado
 * (um dia sem faixa é folga); senão, o do negócio.
 */
export function expedienteEfetivo(doProfissional: FaixaExpediente[], doNegocio: FaixaExpediente[]): FaixaExpediente[] {
  return doProfissional.length > 0 ? doProfissional : doNegocio;
}

/** As janelas de trabalho de um dia, já como instantes no fuso do negócio. */
export function janelasDoDia(data: string, fuso: string, expediente: FaixaExpediente[]): Intervalo[] {
  const dow = diaDaSemana(data);
  return expediente
    .filter((f) => f.diaSemana === dow)
    .map((f) => ({ inicio: instanteLocal(data, f.inicio, fuso), fim: instanteLocal(data, f.fim, fuso) }))
    .filter((j) => j.fim > j.inicio)
    .sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
}

export type EntradaHorariosLivres = {
  /** Dia (YYYY-MM-DD) no fuso do negócio. */
  data: string;
  fuso: string;
  duracaoMin: number;
  /** De quantos em quantos minutos oferecer horários. Padrão: 15. */
  passoMin?: number;
  expediente: FaixaExpediente[];
  bloqueios: Intervalo[];
  /** Agendamentos ativos do profissional. */
  ocupados: Intervalo[];
  /** Horários antes de `agora` não são oferecidos. */
  agora?: Date;
};

/**
 * Horários livres de verdade de um profissional num dia: dentro do expediente,
 * fora de bloqueios, sem sobrepor agendamentos e cabendo a duração inteira.
 */
export function calcularHorariosLivres(e: EntradaHorariosLivres): Intervalo[] {
  const passo = e.passoMin ?? 15;
  if (e.duracaoMin <= 0 || passo <= 0) return [];
  const livres: Intervalo[] = [];
  const vistos = new Set<number>();
  for (const janela of janelasDoDia(e.data, e.fuso, e.expediente)) {
    for (let t = janela.inicio; somarMinutos(t, e.duracaoMin) <= janela.fim; t = somarMinutos(t, passo)) {
      const candidato = { inicio: t, fim: somarMinutos(t, e.duracaoMin) };
      if (e.agora && candidato.inicio < e.agora) continue;
      if (e.bloqueios.some((b) => sobrepoe(candidato, b))) continue;
      if (e.ocupados.some((o) => sobrepoe(candidato, o))) continue;
      if (vistos.has(t.getTime())) continue;
      vistos.add(t.getTime());
      livres.push(candidato);
    }
  }
  return livres.sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
}

export type MotivoForaDaAgenda = "no_passado" | "fora_do_expediente" | "em_bloqueio";

/**
 * Confere se um horário escolhido pode ser marcado (sem olhar outros agendamentos:
 * conflito é garantido pelo banco). Devolve o motivo, ou null se pode.
 */
export function validarEncaixe(e: {
  intervalo: Intervalo;
  data: string;
  fuso: string;
  expediente: FaixaExpediente[];
  bloqueios: Intervalo[];
  agora: Date;
}): MotivoForaDaAgenda | null {
  if (e.intervalo.inicio < e.agora) return "no_passado";
  const janelas = janelasDoDia(e.data, e.fuso, e.expediente);
  if (!janelas.some((j) => contido(e.intervalo, j))) return "fora_do_expediente";
  if (e.bloqueios.some((b) => sobrepoe(e.intervalo, b))) return "em_bloqueio";
  return null;
}

/** marcado → confirmado → chegou → atendido; faltou / cancelado. */
export const TRANSICOES: Readonly<Record<Status, readonly Status[]>> = {
  marcado: ["confirmado", "chegou", "faltou", "cancelado"],
  confirmado: ["chegou", "faltou", "cancelado"],
  chegou: ["atendido", "cancelado"],
  atendido: [],
  faltou: [],
  cancelado: [],
};

export function proximosStatus(atual: Status): readonly Status[] {
  return TRANSICOES[atual];
}

export type ResultadoTransicao = { ok: true } | { ok: false; motivo: "transicao_invalida" | "ainda_nao_comecou" };

/** Pode ir de `atual` para `novo`? "Faltou" só depois da hora marcada. */
export function validarMudancaDeStatus(atual: Status, novo: Status, inicio: Date, agora: Date): ResultadoTransicao {
  if (!TRANSICOES[atual].includes(novo)) return { ok: false, motivo: "transicao_invalida" };
  if (novo === "faltou" && agora < inicio) return { ok: false, motivo: "ainda_nao_comecou" };
  return { ok: true };
}

/** Só se remarca o que ainda não aconteceu. Remarcar volta o status para "marcado". */
export function podeRemarcar(status: Status): boolean {
  return status === "marcado" || status === "confirmado";
}

export function statusAposRemarcar(): Status {
  return "marcado";
}
