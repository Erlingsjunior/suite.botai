/** Intervalo meio-aberto [inicio, fim), igual ao tstzrange do Postgres. */
export type Intervalo = { inicio: Date; fim: Date };

/** Dois intervalos se sobrepõem? 09:00–09:30 e 09:30–10:00 não. */
export function sobrepoe(a: Intervalo, b: Intervalo): boolean {
  return a.inicio.getTime() < b.fim.getTime() && b.inicio.getTime() < a.fim.getTime();
}

/** `a` cabe inteiro dentro de `b`? */
export function contido(a: Intervalo, b: Intervalo): boolean {
  return a.inicio.getTime() >= b.inicio.getTime() && a.fim.getTime() <= b.fim.getTime();
}

export function duracaoEmMinutos(i: Intervalo): number {
  return Math.round((i.fim.getTime() - i.inicio.getTime()) / 60_000);
}
