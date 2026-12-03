import ptBR from "./mensagens/pt-BR.json";
import es from "./mensagens/es.json";
import en from "./mensagens/en.json";

/** Idiomas da suíte. O mesmo pacote serve a web (next-intl) e o celular (i18next). */
export const IDIOMAS = ["pt-BR", "es", "en"] as const;
export type Idioma = (typeof IDIOMAS)[number];
export const IDIOMA_PADRAO: Idioma = "pt-BR";

export type Mensagens = typeof ptBR;

export const MENSAGENS: Record<Idioma, Mensagens> = { "pt-BR": ptBR, es, en };

export function ehIdioma(valor: unknown): valor is Idioma {
  return typeof valor === "string" && (IDIOMAS as readonly string[]).includes(valor);
}

/** Lista todas as chaves ("agenda.titulo") de um objeto de mensagens. */
export function chavesDe(obj: object, prefixo = ""): string[] {
  return Object.entries(obj).flatMap(([chave, valor]) =>
    valor && typeof valor === "object" ? chavesDe(valor, `${prefixo}${chave}.`) : [`${prefixo}${chave}`],
  );
}

/** Variáveis ICU ({nome}) de um texto, ignorando o conteúdo de plurais. */
export function variaveisDe(texto: string): string[] {
  return [...texto.matchAll(/\{(\w+)/g)].map((m) => m[1] ?? "").sort();
}
