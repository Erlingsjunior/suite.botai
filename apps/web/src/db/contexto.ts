import { sql } from "drizzle-orm";
import type { Banco, Transacao } from "./conexao";

/**
 * Roda `fn` numa transação presa a um negócio:
 * 1. `app.negocio_id` = o negócio da sessão (lido pelas políticas de RLS);
 * 2. papel `suite_app`, que não passa por cima do RLS.
 * Tudo que o painel lê ou grava passa por aqui.
 */
export async function comNegocio<T>(db: Banco, negocioId: string, fn: (tx: Transacao) => Promise<T>): Promise<T> {
  if (!negocioId) throw new Error("negocioId é obrigatório");
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.negocio_id', ${negocioId}, true)`);
    await tx.execute(sql`SET LOCAL ROLE suite_app`);
    return fn(tx);
  });
}

/**
 * Acesso sem negócio (só para o login achar a qual negócio o usuário pertence,
 * e para a semente). Não use em regra de domínio.
 */
export async function comoSistema<T>(db: Banco, fn: (tx: Transacao) => Promise<T>): Promise<T> {
  return db.transaction(fn);
}

/** Erro do Postgres, mesmo quando o Drizzle o embrulha. */
export function codigoErroPostgres(erro: unknown): { codigo?: string; restricao?: string } {
  let atual: unknown = erro;
  for (let i = 0; i < 5 && atual; i++) {
    const e = atual as { code?: unknown; constraint?: unknown; constraint_name?: unknown; cause?: unknown };
    if (typeof e.code === "string" && /^[0-9A-Z]{5}$/.test(e.code)) {
      const restricao = (e.constraint ?? e.constraint_name) as string | undefined;
      return { codigo: e.code, restricao };
    }
    atual = e.cause;
  }
  return {};
}

/** 23P01 = exclusion_violation (a restrição sem_conflito). */
export function ehConflitoDeHorario(erro: unknown): boolean {
  const { codigo } = codigoErroPostgres(erro);
  return codigo === "23P01";
}
