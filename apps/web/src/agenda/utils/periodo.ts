import { diasNoMes, inicioDaSemana, inicioDoMes, instanteLocal, somarDias } from "@/shared/utils/datas";

export type Visao = "dia" | "semana" | "mes";

/** Os dias que a visão mostra (no fuso do negócio) e o período [de, ate) para buscar na API. */
export function periodoDaVisao(visao: Visao, data: string, fuso: string) {
  let dias: string[];
  if (visao === "dia") dias = [data];
  else if (visao === "semana") {
    const seg = inicioDaSemana(data);
    dias = Array.from({ length: 7 }, (_, i) => somarDias(seg, i));
  } else {
    // Grade do mês: semanas inteiras (segunda a domingo) cobrindo o mês todo.
    const primeiro = inicioDoMes(data);
    const ultimo = somarDias(primeiro, diasNoMes(data) - 1);
    const inicio = inicioDaSemana(primeiro);
    const fim = somarDias(inicioDaSemana(ultimo), 6);
    dias = [];
    for (let d = inicio; d <= fim; d = somarDias(d, 1)) dias.push(d);
  }
  return {
    dias,
    de: instanteLocal(dias[0]!, "00:00", fuso),
    ate: instanteLocal(somarDias(dias.at(-1)!, 1), "00:00", fuso),
  };
}

/** Anda um passo (dia, semana ou mês) para frente (+1) ou para trás (-1). */
export function navegar(visao: Visao, data: string, passo: 1 | -1): string {
  if (visao === "dia") return somarDias(data, passo);
  if (visao === "semana") return somarDias(data, 7 * passo);
  const [ano, mes] = data.split("-").map(Number) as [number, number];
  const alvo = new Date(Date.UTC(ano, mes - 1 + passo, 1));
  const dia = Math.min(Number(data.slice(8)), diasNoMes(alvo.toISOString().slice(0, 10)));
  return `${alvo.toISOString().slice(0, 8)}${String(dia).padStart(2, "0")}`;
}
