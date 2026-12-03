import { TZDate } from "@date-fns/tz";

/**
 * Datas e fusos. Regra da suíte: instantes viajam em UTC (ISO 8601);
 * "dia" (YYYY-MM-DD) e "hora" (HH:MM) são sempre no fuso do negócio.
 */

const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const HORA = /^(\d{2}):(\d{2})(?::\d{2})?$/;

export function ehData(valor: string): boolean {
  const m = DATA.exec(valor);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === valor;
}

export function partesData(data: string): { ano: number; mes: number; dia: number } {
  const m = DATA.exec(data);
  if (!m || !ehData(data)) throw new Error(`Data inválida: ${data}`);
  return { ano: Number(m[1]), mes: Number(m[2]), dia: Number(m[3]) };
}

/** "09:30" ou "09:30:00" → minutos desde 00:00. Aceita "24:00". */
export function horaParaMinutos(hora: string): number {
  const m = HORA.exec(hora);
  if (!m) throw new Error(`Hora inválida: ${hora}`);
  const h = Number(m[1]), min = Number(m[2]);
  if (h > 24 || min > 59 || (h === 24 && min > 0)) throw new Error(`Hora inválida: ${hora}`);
  return h * 60 + min;
}

export function minutosParaHora(minutos: number): string {
  const h = Math.floor(minutos / 60), m = minutos % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Soma dias a uma data de calendário (sem fuso envolvido). */
export function somarDias(data: string, dias: number): string {
  const { ano, mes, dia } = partesData(data);
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

/** 0 = domingo … 6 = sábado (dia de calendário, não depende de fuso). */
export function diaDaSemana(data: string): number {
  const { ano, mes, dia } = partesData(data);
  return new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay();
}

/** O instante em que o relógio do negócio marca `hora` no dia `data`. */
export function instanteLocal(data: string, hora: string, fuso: string): Date {
  const { ano, mes, dia } = partesData(data);
  const minutos = horaParaMinutos(hora);
  const d = new TZDate(ano, mes - 1, dia, 0, 0, 0, 0, fuso);
  // Soma em "relógio de parede" para respeitar mudanças de horário de verão.
  d.setHours(Math.floor(minutos / 60), minutos % 60, 0, 0);
  return new Date(d.getTime());
}

const formatadores = new Map<string, Intl.DateTimeFormat>();
function partesNoFuso(instante: Date, fuso: string) {
  let f = formatadores.get(fuso);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone: fuso,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    formatadores.set(fuso, f);
  }
  const p = Object.fromEntries(f.formatToParts(instante).map((x) => [x.type, x.value]));
  return { data: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

/** Dia (YYYY-MM-DD) do instante no fuso do negócio. */
export function dataLocal(instante: Date, fuso: string): string {
  return partesNoFuso(instante, fuso).data;
}

/** Hora (HH:MM) do instante no fuso do negócio. */
export function horaLocal(instante: Date, fuso: string): string {
  return partesNoFuso(instante, fuso).hora;
}

/** Minutos desde a meia-noite local. */
export function minutosNoDia(instante: Date, fuso: string): number {
  return horaParaMinutos(horaLocal(instante, fuso));
}

/** [início do dia, início do dia seguinte) no fuso do negócio. */
export function limitesDoDia(data: string, fuso: string): { inicio: Date; fim: Date } {
  return { inicio: instanteLocal(data, "00:00", fuso), fim: instanteLocal(somarDias(data, 1), "00:00", fuso) };
}

/** Segunda-feira da semana da data (semana de segunda a domingo). */
export function inicioDaSemana(data: string): string {
  const dow = diaDaSemana(data);
  return somarDias(data, dow === 0 ? -6 : 1 - dow);
}

export function inicioDoMes(data: string): string {
  return `${data.slice(0, 8)}01`;
}

export function diasNoMes(data: string): number {
  const { ano, mes } = partesData(data);
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

export function somarMinutos(instante: Date, minutos: number): Date {
  return new Date(instante.getTime() + minutos * 60_000);
}

export function fusoValido(fuso: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: fuso });
    return true;
  } catch {
    return false;
  }
}
