import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import type { ConexaoBanco } from "../conexao";
import * as esquema from "../esquema";
import { bancoDeTeste } from "@/shared/testes/banco";

let conexao: ConexaoBanco;
beforeAll(async () => {
  conexao = await bancoDeTeste();
});
afterAll(() => conexao.fechar());

const tabelas = (Object.values(esquema) as unknown[]).filter(
  (v): v is PgTable => typeof v === "object" && v !== null && Symbol.for("drizzle:IsDrizzleTable") in v,
);

describe("o esquema Drizzle bate com as migrações", () => {
  it("descreve todas as tabelas da migração", async () => {
    const r = await conexao.db.execute<{ table_name: string }>(
      sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name <> '_migracoes'`,
    );
    const noBanco = (r as unknown as { rows: { table_name: string }[] }).rows.map((l) => l.table_name).sort();
    expect(tabelas.map((t) => getTableConfig(t).name).sort()).toEqual(noBanco);
  });

  it.each(tabelas.map((t) => [getTableConfig(t).name, t] as const))("%s tem as mesmas colunas", async (nome, tabela) => {
    const r = await conexao.db.execute<{ column_name: string }>(
      sql`SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ${nome}`,
    );
    const noBanco = (r as unknown as { rows: { column_name: string }[] }).rows.map((l) => l.column_name).sort();
    expect(getTableConfig(tabela).columns.map((c) => c.name).sort()).toEqual(noBanco);
  });
});
