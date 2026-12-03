import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { migracao0001 } from "./migracoes/0001_inicial";

/** Migrações em ordem. Nunca edite uma que já rodou: crie a próxima. */
export const MIGRACOES: ReadonlyArray<{ nome: string; sql: string }> = [{ nome: "0001_inicial", sql: migracao0001 }];

/** Roda um script com vários comandos (protocolo simples do Postgres). */
export type ExecutarScript = (script: string) => Promise<void>;

export async function migrar(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: PgDatabase<PgQueryResultHKT, any>,
  executarScript: ExecutarScript,
): Promise<string[]> {
  await db.execute(sql`CREATE TABLE IF NOT EXISTS _migracoes (nome text PRIMARY KEY, em timestamptz NOT NULL DEFAULT now())`);
  const feitas = await db.execute<{ nome: string }>(sql`SELECT nome FROM _migracoes`);
  const linhas = (Array.isArray(feitas) ? feitas : (feitas as { rows: { nome: string }[] }).rows) as { nome: string }[];
  const ja = new Set(linhas.map((l) => l.nome));
  const aplicadas: string[] = [];
  for (const m of MIGRACOES) {
    if (ja.has(m.nome)) continue;
    const nome = m.nome.replace(/'/g, "''");
    try {
      await executarScript(`BEGIN;\n${m.sql}\nINSERT INTO _migracoes (nome) VALUES ('${nome}');\nCOMMIT;`);
    } catch (erro) {
      await executarScript("ROLLBACK;").catch(() => undefined);
      throw new Error(`Migração ${m.nome} falhou`, { cause: erro });
    }
    aplicadas.push(m.nome);
  }
  return aplicadas;
}
