import type { Plano } from "./negocio";

/** Módulos que cada plano libera (seção 11). Mudar de plano não muda código nem apaga dados. */
export type Modulo = "agenda" | "tarefas" | "catalogo" | "caixa" | "clientes" | "ia";

const MODULOS: Record<Plano, readonly Modulo[]> = {
  bot: [],
  bot_agenda: ["agenda", "tarefas"],
  bot_suite: ["agenda", "tarefas", "catalogo", "caixa", "clientes"],
  bot_suite_ia: ["agenda", "tarefas", "catalogo", "caixa", "clientes", "ia"],
};

export function moduloLiberado(plano: Plano, modulo: Modulo): boolean {
  return MODULOS[plano].includes(modulo);
}

/** Profissionais incluídos no plano (extras são cobrados à parte). */
export const PROFISSIONAIS_INCLUIDOS: Record<Plano, number> = { bot: 0, bot_agenda: 3, bot_suite: 5, bot_suite_ia: 10 };
