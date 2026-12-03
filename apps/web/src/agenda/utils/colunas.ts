/** Um card na grade do dia, em minutos desde a meia-noite local. */
export type Bloco = { id: string; inicioMin: number; fimMin: number };
export type BlocoPosicionado = Bloco & { coluna: number; totalColunas: number };

/**
 * Distribui cards que se sobrepõem lado a lado (como agendas de calendário):
 * cada grupo de sobreposição divide a largura entre as colunas que precisa.
 */
export function distribuirEmColunas(blocos: Bloco[]): BlocoPosicionado[] {
  const ordenados = [...blocos].sort((a, b) => a.inicioMin - b.inicioMin || b.fimMin - a.fimMin);
  const resultado: BlocoPosicionado[] = [];
  let grupo: BlocoPosicionado[] = [];
  let fimDoGrupo = -Infinity;
  let colunasFim: number[] = [];

  const fecharGrupo = () => {
    for (const b of grupo) b.totalColunas = colunasFim.length;
    resultado.push(...grupo);
    grupo = [];
    colunasFim = [];
  };

  for (const b of ordenados) {
    if (b.inicioMin >= fimDoGrupo && grupo.length) fecharGrupo();
    let coluna = colunasFim.findIndex((fim) => fim <= b.inicioMin);
    if (coluna === -1) {
      coluna = colunasFim.length;
      colunasFim.push(b.fimMin);
    } else colunasFim[coluna] = b.fimMin;
    grupo.push({ ...b, coluna, totalColunas: 1 });
    fimDoGrupo = Math.max(fimDoGrupo === -Infinity ? b.fimMin : fimDoGrupo, b.fimMin);
  }
  if (grupo.length) fecharGrupo();
  return resultado;
}

/** Arredonda minutos para a grade (15 em 15 por padrão). */
export function encaixarNaGrade(minutos: number, passo = 15): number {
  return Math.max(0, Math.round(minutos / passo) * passo);
}
