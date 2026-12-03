import { horaParaMinutos } from "@/shared/utils/datas";

export type Faixa = { diaSemana: number; inicio: string; fim: string };
export type ProblemaFaixa = "hora_invalida" | "fim_antes_do_inicio" | "sobreposicao";

/** Faixas do mesmo dia não podem se sobrepor, e o fim vem depois do início. Null = tudo certo. */
export function validarFaixas(faixas: Faixa[]): ProblemaFaixa | null {
  const minutos: { dia: number; ini: number; fim: number }[] = [];
  for (const f of faixas) {
    try {
      minutos.push({ dia: f.diaSemana, ini: horaParaMinutos(f.inicio), fim: horaParaMinutos(f.fim) });
    } catch {
      return "hora_invalida";
    }
  }
  if (minutos.some((m) => m.fim <= m.ini)) return "fim_antes_do_inicio";
  for (let dia = 0; dia <= 6; dia++) {
    const doDia = minutos.filter((m) => m.dia === dia).sort((a, b) => a.ini - b.ini);
    for (let i = 1; i < doDia.length; i++) if (doDia[i]!.ini < doDia[i - 1]!.fim) return "sobreposicao";
  }
  return null;
}
