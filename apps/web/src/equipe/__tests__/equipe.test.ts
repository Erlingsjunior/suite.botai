import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ConexaoBanco } from "@/db/conexao";
import { bancoDeTeste, contextoDeTeste, criarNegocioDeTeste } from "@/shared/testes/banco";
import { ErroDominio } from "@/shared/lib/erros";
import {
  atualizarProfissional,
  criarBloqueio,
  criarProfissional,
  listarBloqueios,
  listarExpedientes,
  listarProfissionais,
  removerBloqueio,
  salvarExpedientes,
  validarFaixas,
} from "../index";

let conexao: ConexaoBanco;
beforeAll(async () => {
  conexao = await bancoDeTeste();
});
afterAll(() => conexao.fechar());

async function novo() {
  const n = await criarNegocioDeTeste(conexao.db);
  return { n, ctx: contextoDeTeste(conexao.db, n.negocioId, n.usuarioId, new Date("2030-01-01T12:00:00Z")) };
}

describe("validarFaixas", () => {
  it("aceita manhã e tarde", () => {
    expect(
      validarFaixas([
        { diaSemana: 1, inicio: "09:00", fim: "12:00" },
        { diaSemana: 1, inicio: "13:00", fim: "18:00" },
      ]),
    ).toBeNull();
  });
  it("recusa fim antes do início e sobreposição", () => {
    expect(validarFaixas([{ diaSemana: 1, inicio: "12:00", fim: "09:00" }])).toBe("fim_antes_do_inicio");
    expect(
      validarFaixas([
        { diaSemana: 1, inicio: "09:00", fim: "12:00" },
        { diaSemana: 1, inicio: "11:00", fim: "13:00" },
      ]),
    ).toBe("sobreposicao");
  });
  it("aceita até meia-noite", () => {
    expect(validarFaixas([{ diaSemana: 5, inicio: "18:00", fim: "24:00" }])).toBeNull();
  });
});

describe("profissionais", () => {
  it("cria com cor automática e serviços", async () => {
    const { n, ctx } = await novo();
    const p = await criarProfissional(ctx, { nome: "  Zé  ", itemIds: [n.corte.id] });
    expect(p).toMatchObject({ nome: "Zé", ativo: true, itemIds: [n.corte.id] });
    expect(p.cor).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("atualiza nome, ativo e serviços", async () => {
    const { n, ctx } = await novo();
    const p = await criarProfissional(ctx, { nome: "Zé" });
    const r = await atualizarProfissional(ctx, p.id, { nome: "José", ativo: false, itemIds: [n.corte.id, n.barba.id] });
    expect(r).toMatchObject({ nome: "José", ativo: false });
    expect(r.itemIds.sort()).toEqual([n.corte.id, n.barba.id].sort());
    expect(await listarProfissionais(ctx)).toHaveLength(1);
  });

  it("não aceita serviço de outro negócio", async () => {
    const { ctx } = await novo();
    const { n: outro } = await novo();
    const e = await criarProfissional(ctx, { nome: "Zé", itemIds: [outro.corte.id] }).catch((x: unknown) => x);
    expect((e as ErroDominio).codigo).toBe("invalido");
  });
});

describe("expedientes", () => {
  it("salva e substitui a semana inteira", async () => {
    const { ctx } = await novo();
    const p = await criarProfissional(ctx, { nome: "Zé" });
    await salvarExpedientes(ctx, p.id, [{ diaSemana: 1, inicio: "09:00", fim: "18:00" }]);
    const r = await salvarExpedientes(ctx, p.id, [
      { diaSemana: 2, inicio: "13:00", fim: "18:00" },
      { diaSemana: 2, inicio: "09:00", fim: "12:00" },
      { diaSemana: 6, inicio: "09:00", fim: "24:00" },
    ]);
    expect(r).toEqual([
      { diaSemana: 2, inicio: "09:00", fim: "12:00" },
      { diaSemana: 2, inicio: "13:00", fim: "18:00" },
      { diaSemana: 6, inicio: "09:00", fim: "24:00" },
    ]);
    expect(await listarExpedientes(ctx, p.id)).toEqual(r);
  });

  it("recusa faixa inválida", async () => {
    const { ctx } = await novo();
    const p = await criarProfissional(ctx, { nome: "Zé" });
    const e = await salvarExpedientes(ctx, p.id, [{ diaSemana: 1, inicio: "18:00", fim: "09:00" }]).catch((x: unknown) => x);
    expect((e as ErroDominio).codigo).toBe("invalido");
  });
});

describe("bloqueios", () => {
  it("cria, lista pelo período e remove", async () => {
    const { ctx } = await novo();
    const p = await criarProfissional(ctx, { nome: "Zé" });
    const b = await criarBloqueio(ctx, {
      profissionalId: p.id,
      inicio: new Date("2030-01-08T15:00:00Z"),
      fim: new Date("2030-01-08T16:00:00Z"),
      motivo: "Almoço",
    });
    const todos = await criarBloqueio(ctx, {
      profissionalId: null,
      inicio: new Date("2030-01-09T03:00:00Z"),
      fim: new Date("2030-01-10T03:00:00Z"),
      motivo: "Feriado",
    });
    expect(await listarBloqueios(ctx, new Date("2030-01-08T00:00:00Z"), new Date("2030-01-11T00:00:00Z"))).toHaveLength(2);
    expect(await listarBloqueios(ctx, new Date("2030-01-08T16:00:00Z"), new Date("2030-01-09T00:00:00Z"))).toEqual([]);
    await removerBloqueio(ctx, b.id);
    expect((await listarBloqueios(ctx, new Date("2030-01-01T00:00:00Z"), new Date("2030-02-01T00:00:00Z"))).map((x) => x.id)).toEqual([
      todos.id,
    ]);
  });

  it("recusa fim antes do início", async () => {
    const { ctx } = await novo();
    const e = await criarBloqueio(ctx, {
      inicio: new Date("2030-01-08T16:00:00Z"),
      fim: new Date("2030-01-08T15:00:00Z"),
      motivo: "x",
    }).catch((x: unknown) => x);
    expect((e as ErroDominio).codigo).toBe("invalido");
  });
});
