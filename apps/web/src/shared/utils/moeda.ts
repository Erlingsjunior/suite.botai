/** Dinheiro sempre em centavos (inteiro). Só a tela formata. */
export function formatarCentavos(centavos: number, idioma = "pt-BR", moeda = "BRL"): string {
  return new Intl.NumberFormat(idioma, { style: "currency", currency: moeda }).format(centavos / 100);
}

/** "45", "45,9", "1.234,56", "45.90" → centavos. Null se inválido. */
export function textoParaCentavos(texto: string): number | null {
  const limpo = texto.trim().replace(/[^\d.,]/g, "");
  if (!limpo) return null;
  const ultimoSeparador = Math.max(limpo.lastIndexOf(","), limpo.lastIndexOf("."));
  let inteiro = limpo, fracao = "";
  if (ultimoSeparador >= 0 && limpo.length - ultimoSeparador - 1 <= 2) {
    inteiro = limpo.slice(0, ultimoSeparador);
    fracao = limpo.slice(ultimoSeparador + 1);
  }
  inteiro = inteiro.replace(/[.,]/g, "");
  if (!/^\d*$/.test(inteiro) || !/^\d*$/.test(fracao)) return null;
  return Number(inteiro || "0") * 100 + Number(fracao.padEnd(2, "0") || "0");
}
