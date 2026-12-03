/** Formatação para a tela, sempre no fuso do negócio e no idioma de quem vê. */

export function formatarHora(iso: string | Date, fuso: string, idioma: string): string {
  return new Intl.DateTimeFormat(idioma, { timeZone: fuso, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(
    typeof iso === "string" ? new Date(iso) : iso,
  );
}

export function formatarFaixa(inicio: string, fim: string, fuso: string, idioma: string): string {
  return `${formatarHora(inicio, fuso, idioma)}–${formatarHora(fim, fuso, idioma)}`;
}

/** Data de calendário (YYYY-MM-DD) formatada; não depende de fuso. */
export function formatarDia(data: string, idioma: string, opcoes: Intl.DateTimeFormatOptions): string {
  const [a, m, d] = data.split("-").map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(idioma, { timeZone: "UTC", ...opcoes }).format(new Date(Date.UTC(a, m - 1, d, 12)));
}

export function formatarDataHora(iso: string, fuso: string, idioma: string): string {
  return new Intl.DateTimeFormat(idioma, {
    timeZone: fuso,
    weekday: "short",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

const primeiraMaiuscula = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/** Título do período: "Quinta-feira, 3 de dezembro de 2026", "30 de nov. – 6 de dez. de 2026", "Dezembro de 2026". */
export function tituloDoPeriodo(visao: "dia" | "semana" | "mes", dias: string[], data: string, idioma: string): string {
  if (visao === "dia") return primeiraMaiuscula(formatarDia(data, idioma, { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  if (visao === "mes") return primeiraMaiuscula(formatarDia(data, idioma, { month: "long", year: "numeric" }));
  const f = new Intl.DateTimeFormat(idioma, { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
  const [a1, m1, d1] = dias[0]!.split("-").map(Number) as [number, number, number];
  const [a2, m2, d2] = dias.at(-1)!.split("-").map(Number) as [number, number, number];
  return primeiraMaiuscula(f.formatRange(new Date(Date.UTC(a1, m1 - 1, d1, 12)), new Date(Date.UTC(a2, m2 - 1, d2, 12))));
}
