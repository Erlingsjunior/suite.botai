import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import type { ConexaoBanco } from "../conexao";
import { comNegocio, comoSistema, ehConflitoDeHorario } from "../contexto";
import { agendamentos, clientes, profissionais, itens, auditoria } from "../esquema";
import { migrar } from "../migrar";
import { bancoDeTeste, criarNegocioDeTeste } from "@/shared/testes/banco";
import { semearDesenvolvimento, USUARIO_TESTE } from "../semente";

let conexao: ConexaoBanco;
let a: Awaited<ReturnType<typeof criarNegocioDeTeste>>;
let b: Awaited<ReturnType<typeof criarNegocioDeTeste>>;

/** Mensagem do erro com as causas (o Drizzle embrulha o erro do Postgres). */
async function falhaCom(promessa: Promise<unknown>): Promise<string> {
  const e = await promessa.then(
    () => null,
    (x: unknown) => x,
  );
  if (!e) throw new Error("deveria ter falhado");
  const partes: string[] = [];
  for (let atual: unknown = e; atual; atual = (atual as { cause?: unknown }).cause) partes.push(String((atual as Error).message));
  return partes.join(" | ");
}

const linhas = <T>(r: unknown): T[] => (Array.isArray(r) ? r : (r as { rows: T[] }).rows) as T[];

beforeAll(async () => {
  conexao = await bancoDeTeste();
  a = await criarNegocioDeTeste(conexao.db);
  b = await criarNegocioDeTeste(conexao.db);
});
afterAll(() => conexao.fechar());

async function criarProfissionalECliente(negocioId: string) {
  return comoSistema(conexao.db, async (tx) => {
    const [p] = await tx.insert(profissionais).values({ negocioId, nome: "Zé" }).returning();
    const [c] = await tx.insert(clientes).values({ negocioId, nome: "João" }).returning();
    return { profissionalId: p!.id, clienteId: c!.id };
  });
}

describe("migrações", () => {
  it("são idempotentes (rodar de novo não faz nada)", async () => {
    expect(await migrar(conexao.db, conexao.executarScript)).toEqual([]);
  });

  it("a semente de desenvolvimento cria o negócio e o usuário de teste uma vez só", async () => {
    const primeira = await semearDesenvolvimento(conexao.db);
    const segunda = await semearDesenvolvimento(conexao.db);
    expect(segunda).toEqual(primeira);
    const r = await conexao.db.execute(sql`SELECT count(*)::int AS n FROM usuarios WHERE firebase_uid = ${USUARIO_TESTE.firebaseUid}`);
    expect(linhas<{ n: number }>(r)[0]?.n).toBe(1);
  });
});

describe("restrição sem_conflito (o banco garante o horário)", () => {
  it("recusa dois agendamentos ativos sobrepostos do mesmo profissional", async () => {
    const { profissionalId, clienteId } = await criarProfissionalECliente(a.negocioId);
    const base = {
      negocioId: a.negocioId,
      clienteId,
      profissionalId,
      itemId: a.corte.id,
      origem: "painel" as const,
      precoCentavos: 4500,
    };
    await comoSistema(conexao.db, (tx) =>
      tx.insert(agendamentos).values({ ...base, inicio: new Date("2030-01-07T12:00:00Z"), fim: new Date("2030-01-07T12:30:00Z") }),
    );

    // Encostado: pode.
    await comoSistema(conexao.db, (tx) =>
      tx.insert(agendamentos).values({ ...base, inicio: new Date("2030-01-07T12:30:00Z"), fim: new Date("2030-01-07T13:00:00Z") }),
    );

    // Sobreposto: o banco recusa com 23P01.
    const erro = await comoSistema(conexao.db, (tx) =>
      tx.insert(agendamentos).values({ ...base, inicio: new Date("2030-01-07T12:15:00Z"), fim: new Date("2030-01-07T12:45:00Z") }),
    ).catch((e: unknown) => e);
    expect(ehConflitoDeHorario(erro)).toBe(true);
  });

  it("cancelado e faltou liberam o horário", async () => {
    const { profissionalId, clienteId } = await criarProfissionalECliente(a.negocioId);
    const base = {
      negocioId: a.negocioId,
      clienteId,
      profissionalId,
      itemId: a.corte.id,
      origem: "painel" as const,
      precoCentavos: 4500,
      inicio: new Date("2030-01-08T12:00:00Z"),
      fim: new Date("2030-01-08T12:30:00Z"),
    };
    await comoSistema(conexao.db, (tx) => tx.insert(agendamentos).values({ ...base, status: "cancelado" }));
    await comoSistema(conexao.db, (tx) => tx.insert(agendamentos).values({ ...base, status: "faltou" }));
    await comoSistema(conexao.db, (tx) => tx.insert(agendamentos).values({ ...base, status: "marcado" }));
    const erro = await comoSistema(conexao.db, (tx) => tx.insert(agendamentos).values({ ...base, status: "confirmado" })).catch(
      (e: unknown) => e,
    );
    expect(ehConflitoDeHorario(erro)).toBe(true);
  });

  it("profissionais diferentes podem atender no mesmo horário", async () => {
    const p1 = await criarProfissionalECliente(a.negocioId);
    const p2 = await criarProfissionalECliente(a.negocioId);
    const comum = {
      negocioId: a.negocioId,
      itemId: a.corte.id,
      origem: "painel" as const,
      precoCentavos: 4500,
      inicio: new Date("2030-01-09T12:00:00Z"),
      fim: new Date("2030-01-09T12:30:00Z"),
    };
    await comoSistema(conexao.db, async (tx) => {
      await tx.insert(agendamentos).values({ ...comum, ...p1 });
      await tx.insert(agendamentos).values({ ...comum, ...p2 });
    });
  });

  it("recusa fim antes do início", async () => {
    const { profissionalId, clienteId } = await criarProfissionalECliente(a.negocioId);
    await expect(
      comoSistema(conexao.db, (tx) =>
        tx.insert(agendamentos).values({
          negocioId: a.negocioId,
          clienteId,
          profissionalId,
          itemId: a.corte.id,
          origem: "painel",
          precoCentavos: 0,
          inicio: new Date("2030-01-10T12:00:00Z"),
          fim: new Date("2030-01-10T11:00:00Z"),
        }),
      ),
    ).rejects.toThrow();
  });
});

describe("Row Level Security (um negócio nunca vê o outro)", () => {
  it("lista só os itens do negócio da sessão, mesmo sem filtro no código", async () => {
    const deA = await comNegocio(conexao.db, a.negocioId, (tx) => tx.select().from(itens));
    expect(deA.length).toBeGreaterThan(0);
    expect(deA.every((i) => i.negocioId === a.negocioId)).toBe(true);
  });

  it("não deixa gravar linha de outro negócio", async () => {
    expect(
      await falhaCom(
        comNegocio(conexao.db, a.negocioId, (tx) => tx.insert(profissionais).values({ negocioId: b.negocioId, nome: "Intruso" })),
      ),
    ).toMatch(/row-level security/i);
  });

  it("não deixa alterar linha de outro negócio (o update simplesmente não acha)", async () => {
    const alterados = await comNegocio(conexao.db, a.negocioId, (tx) =>
      tx.update(itens).set({ nome: "Hackeado" }).where(sql`${itens.id} = ${b.corte.id}`).returning(),
    );
    expect(alterados).toEqual([]);
  });

  it("sem negócio na sessão, não vê nada", async () => {
    const r = await conexao.db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE suite_app`);
      return tx.select().from(itens);
    });
    expect(r).toEqual([]);
  });

  it("auditoria não pode ser apagada pelo papel da aplicação", async () => {
    expect(await falhaCom(comNegocio(conexao.db, a.negocioId, (tx) => tx.delete(auditoria)))).toMatch(/permission denied/i);
  });
});
