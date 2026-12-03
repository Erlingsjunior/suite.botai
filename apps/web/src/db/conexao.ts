import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as esquema from "./esquema";
import { migrar } from "./migrar";

export type Banco = PgDatabase<PgQueryResultHKT, typeof esquema>;
export type Transacao = Parameters<Parameters<Banco["transaction"]>[0]>[0];
/** Qualquer coisa que faz consulta: o banco ou uma transação aberta. */
export type Executor = Banco | Transacao;

export type ConexaoBanco = {
  db: Banco;
  tipo: "pglite" | "postgres";
  executarScript: (script: string) => Promise<void>;
  fechar: () => Promise<void>;
};

/**
 * Abre o banco:
 * - `DATABASE_URL` definido → Postgres de verdade (Neon, contêiner…), via postgres.js;
 * - senão → PGlite (Postgres em WebAssembly) gravando em `pasta`, ou em memória com `"memory://"`.
 * Roda as migrações pendentes antes de devolver.
 */
export async function abrirBanco(opcoes: { url?: string; pasta?: string } = {}): Promise<ConexaoBanco> {
  if (opcoes.url) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const cliente = postgres(opcoes.url, { max: 5, prepare: false });
    const db = drizzle(cliente, { schema: esquema }) as unknown as Banco;
    const executarScript = async (script: string) => void (await cliente.unsafe(script));
    await migrar(db, executarScript);
    return { db, tipo: "postgres", executarScript, fechar: () => cliente.end() };
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { btree_gist } = await import("@electric-sql/pglite/contrib/btree_gist");
  const { drizzle } = await import("drizzle-orm/pglite");
  const pasta = opcoes.pasta ?? "memory://";
  if (!pasta.startsWith("memory://")) mkdirSync(pasta, { recursive: true });
  const cliente = await PGlite.create(pasta, { extensions: { btree_gist } });
  const db = drizzle(cliente, { schema: esquema }) as unknown as Banco;
  const executarScript = async (script: string) => void (await cliente.exec(script));
  await migrar(db, executarScript);
  return { db, tipo: "pglite", executarScript, fechar: () => cliente.close() };
}

type Global = { __suiteBanco?: Promise<ConexaoBanco> };

/**
 * O banco da aplicação (um só por processo, inclusive com o hot reload do `next dev`).
 * Na primeira abertura em modo de desenvolvimento, cria o negócio e o usuário de teste.
 */
export function obterBanco(): Promise<ConexaoBanco> {
  const g = globalThis as Global;
  g.__suiteBanco ??= (async () => {
    const url = process.env.DATABASE_URL?.trim() || undefined;
    const configurada = process.env.PGLITE_PASTA ?? ".dados/pglite";
    const pasta = configurada.startsWith("memory://") ? configurada : path.resolve(configurada);
    const conexao = await abrirBanco(url ? { url } : { pasta });
    if (conexao.tipo === "pglite") {
      const { semearDesenvolvimento } = await import("./semente");
      await semearDesenvolvimento(conexao.db);
    }
    return conexao;
  })().catch((erro) => {
    delete g.__suiteBanco;
    throw erro;
  });
  return g.__suiteBanco;
}
