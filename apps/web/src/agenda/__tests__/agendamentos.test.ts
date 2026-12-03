import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ConexaoBanco } from "@/db/conexao";
import { bancoDeTeste, contextoDeTeste, criarNegocioDeTeste } from "@/shared/testes/banco";
import { criarBloqueio, criarProfissional, salvarExpedientes } from "@/equipe";
import { atualizarItem } from "@/catalogo";
import { CanalRegistro, definirCanalDeAvisos } from "@/notificacoes";
import { ErroDominio } from "@/shared/lib/erros";
import { horaLocal, instanteLocal } from "@/shared/utils/datas";
import {
  criarAgendamento,
  listarAgendamentos,
  listarHorariosLivres,
  mudarStatusAgendamento,
  remarcarAgendamento,
} from "../server/agendamentos";
import type { Contexto } from "@/shared/lib/contexto";

const FUSO = "America/Sao_Paulo";
const DIA = "2030-01-08"; // terça
const h = (hora: string, data = DIA) => instanteLocal(data, hora, FUSO);
const AGORA = h("08:00");

let conexao: ConexaoBanco;
let neg: Awaited<ReturnType<typeof criarNegocioDeTeste>>;
let ctx: Contexto;
let ze: { id: string };
let leo: { id: string };

async function erroDe(p: Promise<unknown>): Promise<ErroDominio> {
  const e = await p.then(
    () => null,
    (x: unknown) => x,
  );
  if (!(e instanceof ErroDominio)) throw new Error(`esperava ErroDominio, veio ${String(e)}`);
  return e;
}

beforeAll(async () => {
  conexao = await bancoDeTeste();
});
afterAll(() => conexao.fechar());

beforeEach(async () => {
  neg = await criarNegocioDeTeste(conexao.db);
  ctx = contextoDeTeste(conexao.db, neg.negocioId, neg.usuarioId, AGORA);
  ze = await criarProfissional(ctx, { nome: "Zé", itemIds: [neg.corte.id, neg.barba.id] });
  leo = await criarProfissional(ctx, { nome: "Léo", itemIds: [neg.corte.id] });
  // Terça: 09–12 e 13–18 (almoço fora do expediente).
  for (const p of [ze, leo])
    await salvarExpedientes(ctx, p.id, [
      { diaSemana: 2, inicio: "09:00", fim: "12:00" },
      { diaSemana: 2, inicio: "13:00", fim: "18:00" },
    ]);
});

const marcar = (inicio: Date, profissionalId = ze.id, itemId = neg.corte.id, cliente = { nome: "João Silva", telefone: "(11) 99999-0000" }) =>
  criarAgendamento(ctx, { cliente, profissionalId, itemId, inicio });

describe("marcar", () => {
  it("marca com o preço e a duração do serviço, e o card traz tudo", async () => {
    const a = await marcar(h("09:00"));
    expect(a).toMatchObject({
      status: "marcado",
      origem: "painel",
      precoCentavos: 4500,
      profissionalNome: "Zé",
      itemNome: "Corte",
      cliente: { nome: "João Silva", telefone: "+5511999990000" },
    });
    expect(horaLocal(new Date(a.fim), FUSO)).toBe("09:30");
  });

  it("reaproveita o cliente pelo telefone, em qualquer formato", async () => {
    const a = await marcar(h("09:00"));
    const b = await marcar(h("10:00"), ze.id, neg.corte.id, { nome: "Joãozinho", telefone: "+55 11 99999-0000" });
    expect(b.cliente.id).toBe(a.cliente.id);
    expect(b.cliente.nome).toBe("João Silva");
  });

  it("guarda o preço do dia: mudar o preço depois não mexe no agendamento", async () => {
    const a = await marcar(h("09:00"));
    await atualizarItem(ctx, neg.corte.id, { precoCentavos: 6000 });
    const [lido] = await listarAgendamentos(ctx, { de: h("00:00"), ate: h("23:59") });
    expect(lido?.id).toBe(a.id);
    expect(lido?.precoCentavos).toBe(4500);
  });

  it("conflito: o segundo recebe 'horário ocupado' com sugestões", async () => {
    await marcar(h("09:00"));
    const e = await erroDe(marcar(h("09:15")));
    expect(e.codigo).toBe("horario_ocupado");
    expect(e.status).toBe(409);
    const sugeridos = e.extras.sugestoes!.map((s) => horaLocal(new Date(s.inicio), FUSO));
    expect(sugeridos.length).toBeGreaterThan(0);
    expect(sugeridos).not.toContain("09:00");
    expect(sugeridos).not.toContain("09:15");
    expect(sugeridos).toContain("09:30");
  });

  it("dois pedidos ao mesmo tempo no mesmo horário: um passa, o outro é recusado", async () => {
    const r = await Promise.allSettled([marcar(h("10:00")), marcar(h("10:00"), ze.id, neg.corte.id, { nome: "Ana", telefone: "" })]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    const recusado = r.find((x) => x.status === "rejected") as PromiseRejectedResult;
    expect((recusado.reason as ErroDominio).codigo).toBe("horario_ocupado");
  });

  it("outro profissional pode no mesmo horário", async () => {
    await marcar(h("09:00"));
    await expect(marcar(h("09:00"), leo.id)).resolves.toMatchObject({ profissionalNome: "Léo" });
  });

  it("recusa fora do expediente, no almoço, em bloqueio e no passado", async () => {
    expect((await erroDe(marcar(h("08:30")))).codigo).toBe("fora_do_expediente");
    expect((await erroDe(marcar(h("11:45")))).codigo).toBe("fora_do_expediente");
    await criarBloqueio(ctx, { profissionalId: ze.id, inicio: h("15:00"), fim: h("16:00"), motivo: "Dentista" });
    expect((await erroDe(marcar(h("15:30")))).codigo).toBe("em_bloqueio");
    await expect(marcar(h("15:30"), leo.id)).resolves.toBeTruthy();
    expect((await erroDe(marcar(h("07:00", "2030-01-07")))).codigo).toBe("no_passado");
  });

  it("bloqueio para todos vale para a equipe inteira", async () => {
    await criarBloqueio(ctx, { profissionalId: null, inicio: h("00:00"), fim: h("00:00", "2030-01-09"), motivo: "Feriado" });
    expect((await erroDe(marcar(h("10:00"), leo.id))).codigo).toBe("em_bloqueio");
    const livres = await listarHorariosLivres(ctx, { itemId: neg.corte.id, data: DIA });
    expect(livres.horarios).toEqual([]);
  });

  it("recusa profissional que não faz o serviço", async () => {
    expect((await erroDe(marcar(h("09:00"), leo.id, neg.barba.id))).codigo).toBe("profissional_nao_faz_servico");
  });

  it("recusa serviço desativado", async () => {
    await atualizarItem(ctx, neg.corte.id, { ativo: false });
    expect((await erroDe(marcar(h("09:00")))).codigo).toBe("item_inativo");
  });

  it("recusa telefone que não é telefone", async () => {
    expect((await erroDe(marcar(h("09:00"), ze.id, neg.corte.id, { nome: "X", telefone: "123" }))).codigo).toBe("invalido");
  });
});

describe("horários livres", () => {
  it("considera expediente, duração e agendamentos", async () => {
    await marcar(h("09:00"));
    const r = await listarHorariosLivres(ctx, { itemId: neg.barba.id, data: DIA, profissionalId: ze.id });
    const horas = r.horarios.map((x) => horaLocal(new Date(x.inicio), FUSO));
    expect(r.fuso).toBe(FUSO);
    expect(horas[0]).toBe("09:30");
    expect(horas).not.toContain("11:30"); // barba de 45 min passaria do meio-dia
    expect(horas).toContain("11:15");
    expect(horas).toContain("13:00");
  });

  it("sem profissional, junta todos que fazem o serviço", async () => {
    const r = await listarHorariosLivres(ctx, { itemId: neg.corte.id, data: DIA });
    expect(new Set(r.horarios.map((x) => x.profissionalId))).toEqual(new Set([ze.id, leo.id]));
  });

  it("ao remarcar, não conta o próprio agendamento como ocupado", async () => {
    const a = await marcar(h("09:00"));
    const r = await listarHorariosLivres(ctx, { itemId: neg.corte.id, data: DIA, profissionalId: ze.id, ignorarAgendamentoId: a.id });
    expect(r.horarios.map((x) => horaLocal(new Date(x.inicio), FUSO))).toContain("09:00");
  });
});

describe("remarcar", () => {
  it("muda o horário, mantém a duração e volta para 'marcado'", async () => {
    const a = await marcar(h("09:00"));
    await mudarStatusAgendamento(ctx, a.id, "confirmado");
    const r = await remarcarAgendamento(ctx, a.id, { inicio: h("14:00") });
    expect(horaLocal(new Date(r.inicio), FUSO)).toBe("14:00");
    expect(horaLocal(new Date(r.fim), FUSO)).toBe("14:30");
    expect(r.status).toBe("marcado");
  });

  it("pode trocar de profissional", async () => {
    const a = await marcar(h("09:00"));
    const r = await remarcarAgendamento(ctx, a.id, { inicio: h("09:00"), profissionalId: leo.id });
    expect(r.profissionalNome).toBe("Léo");
  });

  it("pode empurrar 15 minutos sobrepondo o próprio horário antigo", async () => {
    const a = await marcar(h("09:00"));
    await expect(remarcarAgendamento(ctx, a.id, { inicio: h("09:15") })).resolves.toBeTruthy();
  });

  it("recusa remarcar em cima de outro agendamento, com sugestões", async () => {
    await marcar(h("10:00"));
    const b = await marcar(h("14:00"));
    const e = await erroDe(remarcarAgendamento(ctx, b.id, { inicio: h("10:15") }));
    expect(e.codigo).toBe("horario_ocupado");
    const sugeridos = e.extras.sugestoes!.map((s) => horaLocal(new Date(s.inicio), FUSO));
    expect(sugeridos).toContain("10:30"); // a mais próxima depois do ocupado
    expect(sugeridos).not.toContain("10:00");
    expect(sugeridos.length).toBeLessThanOrEqual(6);
  });

  it("não remarca o que já aconteceu ou foi cancelado", async () => {
    const a = await marcar(h("09:00"));
    await mudarStatusAgendamento(ctx, a.id, "cancelado");
    expect((await erroDe(remarcarAgendamento(ctx, a.id, { inicio: h("14:00") }))).codigo).toBe("nao_pode_remarcar");
  });

  it("recusa remarcar para fora do expediente", async () => {
    const a = await marcar(h("09:00"));
    expect((await erroDe(remarcarAgendamento(ctx, a.id, { inicio: h("12:15") }))).codigo).toBe("fora_do_expediente");
  });
});

describe("status", () => {
  it("segue o caminho e registra", async () => {
    const a = await marcar(h("09:00"));
    expect((await mudarStatusAgendamento(ctx, a.id, "confirmado")).status).toBe("confirmado");
    expect((await mudarStatusAgendamento(ctx, a.id, "chegou")).status).toBe("chegou");
    expect((await mudarStatusAgendamento(ctx, a.id, "atendido")).status).toBe("atendido");
    expect((await erroDe(mudarStatusAgendamento(ctx, a.id, "cancelado"))).codigo).toBe("transicao_invalida");
  });

  it("cancelar libera o horário para outro cliente", async () => {
    const a = await marcar(h("09:00"));
    await mudarStatusAgendamento(ctx, a.id, "cancelado");
    await expect(marcar(h("09:00"), ze.id, neg.corte.id, { nome: "Ana", telefone: "" })).resolves.toBeTruthy();
  });

  it("falta só depois do horário", async () => {
    const a = await marcar(h("09:00"));
    expect((await erroDe(mudarStatusAgendamento(ctx, a.id, "faltou"))).codigo).toBe("transicao_invalida");
    const depois = { ...ctx, agora: () => h("09:20") };
    expect((await mudarStatusAgendamento(depois, a.id, "faltou")).status).toBe("faltou");
  });
});

describe("isolamento e avisos", () => {
  it("um negócio não enxerga nem mexe na agenda do outro", async () => {
    const a = await marcar(h("09:00"));
    const outro = await criarNegocioDeTeste(conexao.db);
    const ctxOutro = contextoDeTeste(conexao.db, outro.negocioId, outro.usuarioId, AGORA);
    expect(await listarAgendamentos(ctxOutro, { de: h("00:00"), ate: h("23:59") })).toEqual([]);
    expect((await erroDe(mudarStatusAgendamento(ctxOutro, a.id, "cancelado"))).codigo).toBe("nao_encontrado");
    const usandoProfissionalAlheio = criarAgendamento(ctxOutro, {
      cliente: { nome: "X" },
      profissionalId: ze.id,
      itemId: neg.corte.id,
      inicio: h("10:00"),
    });
    expect((await erroDe(usandoProfissionalAlheio)).codigo).toBe("nao_encontrado");
  });

  it("agendamento do bot avisa o dono; do painel, não", async () => {
    const canal = new CanalRegistro();
    definirCanalDeAvisos(canal);
    await marcar(h("09:00"));
    expect(canal.enviados).toHaveLength(0);
    const b = await criarAgendamento(
      ctx,
      { cliente: { nome: "Ana Paula", telefone: "11988887777" }, profissionalId: ze.id, itemId: neg.corte.id, inicio: h("10:00") },
      "bot",
    );
    expect(b.origem).toBe("bot");
    expect(canal.enviados).toHaveLength(1);
    expect(canal.enviados[0]).toMatchObject({ tipo: "agendamento_novo", negocioId: neg.negocioId });
    await mudarStatusAgendamento(ctx, b.id, "cancelado");
    expect(canal.enviados.map((x) => x.tipo)).toEqual(["agendamento_novo", "agendamento_cancelado"]);
  });

  it("funcionário não configura a equipe", async () => {
    const func = { ...ctx, papel: "funcionario" as const };
    expect((await erroDe(criarProfissional(func, { nome: "Novo" }))).codigo).toBe("proibido");
  });
});
