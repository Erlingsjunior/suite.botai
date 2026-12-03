/**
 * Testes de contrato: chamam as rotas de verdade (com sessão do usuário de teste,
 * banco PGlite em memória) e conferem cada resposta contra o Zod gerado do openapi.yaml.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import * as z from "@suite/cliente/zod";
import { obterBanco } from "@/db/conexao";
import { instanteLocal, somarDias, diaDaSemana } from "@/shared/utils/datas";

process.env.PGLITE_PASTA = "memory://";
process.env.AUTH_MODO = "desenvolvimento";

import * as sessao from "@/app/api/v1/sessao/route";
import * as negocio from "@/app/api/v1/negocio/route";
import * as profissionais from "@/app/api/v1/profissionais/route";
import * as profissional from "@/app/api/v1/profissionais/[id]/route";
import * as expedientes from "@/app/api/v1/profissionais/[id]/expedientes/route";
import * as bloqueios from "@/app/api/v1/bloqueios/route";
import * as bloqueio from "@/app/api/v1/bloqueios/[id]/route";
import * as itens from "@/app/api/v1/itens/route";
import * as item from "@/app/api/v1/itens/[id]/route";
import * as agendamentos from "@/app/api/v1/agendamentos/route";
import * as remarcar from "@/app/api/v1/agendamentos/[id]/remarcar/route";
import * as status from "@/app/api/v1/agendamentos/[id]/status/route";
import * as horariosLivres from "@/app/api/v1/horarios-livres/route";

const BASE = "http://localhost:3100";
let cookie = "";

function req(caminho: string, metodo = "GET", corpo?: unknown, comCookie = true) {
  return new NextRequest(`${BASE}${caminho}`, {
    method: metodo,
    headers: { "content-type": "application/json", ...(comCookie && cookie ? { cookie: `suite_sessao=${cookie}` } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
}
const p = <T>(params: T) => ({ params: Promise.resolve(params) });

/** Próxima data (no futuro) que cai no dia da semana pedido. */
function proximo(dow: number) {
  let d = new Date().toISOString().slice(0, 10);
  d = somarDias(d, 2);
  while (diaDaSemana(d) !== dow) d = somarDias(d, 1);
  return d;
}
const DIA = proximo(2);
const h = (hora: string) => instanteLocal(DIA, hora, "America/Sao_Paulo").toISOString();

beforeAll(async () => {
  await obterBanco();
});
afterAll(async () => (await obterBanco()).fechar());

describe("API v1 segue o contrato", () => {
  it("sem sessão: 401 no formato Erro", async () => {
    const r = await profissionais.GET(req("/api/v1/profissionais", "GET", undefined, false), p({}));
    expect(r.status).toBe(401);
    expect(z.erroSchema.parse(await r.json()).codigo).toBe("nao_autenticado");
  });

  it("entra com o usuário de teste e lê a sessão", async () => {
    const r = await sessao.POST(req("/api/v1/sessao", "POST", {}, false));
    expect(r.status).toBe(200);
    const corpo = z.sessaoSchema.parse(await r.json());
    expect(corpo).toMatchObject({ modo: "desenvolvimento", papel: "dono" });
    cookie = r.cookies.get("suite_sessao")!.value;
    expect(cookie).toMatch(/^dev\./);
    const lida = await sessao.GET(req("/api/v1/sessao"));
    expect(z.obterSessao200Schema.parse(await lida.json()).usuario.email).toBe("teste@suite.local");
  });

  it("cookie adulterado não entra", async () => {
    const r = await sessao.GET(
      new NextRequest(`${BASE}/api/v1/sessao`, { headers: { cookie: `suite_sessao=${cookie.slice(0, -2)}xx` } }),
    );
    expect(r.status).toBe(401);
  });

  let itemId = "";
  let zeId = "";
  let agId = "";

  it("itens: lista, cria e atualiza", async () => {
    const lista = z.listarItens200Schema.parse(await (await itens.GET(req("/api/v1/itens"), p({}))).json());
    expect(lista.map((i) => i.nome)).toContain("Corte");
    itemId = lista.find((i) => i.nome === "Corte")!.id;
    const criado = await itens.POST(req("/api/v1/itens", "POST", { nome: "Sobrancelha", precoCentavos: 2000, duracaoMin: 15 }), p({}));
    expect(criado.status).toBe(201);
    const novo = z.criarItem201Schema.parse(await criado.json());
    const r = await item.PATCH(req(`/api/v1/itens/${novo.id}`, "PATCH", { precoCentavos: 2500 }), p({ id: novo.id }));
    expect(z.atualizarItem200Schema.parse(await r.json()).precoCentavos).toBe(2500);
  });

  it("dados inválidos: 400", async () => {
    const r = await itens.POST(req("/api/v1/itens", "POST", { nome: "X", precoCentavos: -1, duracaoMin: 15 }), p({}));
    expect(r.status).toBe(400);
    expect(z.erroSchema.parse(await r.json()).codigo).toBe("invalido");
  });

  it("equipe: profissional, expediente e bloqueio", async () => {
    const r = await profissionais.POST(req("/api/v1/profissionais", "POST", { nome: "Zé", itemIds: [itemId] }), p({}));
    expect(r.status).toBe(201);
    zeId = z.criarProfissional201Schema.parse(await r.json()).id;
    const exp = await expedientes.PUT(
      req(`/api/v1/profissionais/${zeId}/expedientes`, "PUT", { expedientes: [{ diaSemana: 2, inicio: "09:00", fim: "18:00" }] }),
      p({ id: zeId }),
    );
    expect(z.salvarExpedientes200Schema.parse(await exp.json())).toHaveLength(1);
    const lidos = await expedientes.GET(req(`/api/v1/profissionais/${zeId}/expedientes`), p({ id: zeId }));
    expect(z.listarExpedientes200Schema.parse(await lidos.json())).toHaveLength(1);
    const edit = await profissional.PATCH(req(`/api/v1/profissionais/${zeId}`, "PATCH", { cor: "#123456" }), p({ id: zeId }));
    expect(z.atualizarProfissional200Schema.parse(await edit.json()).cor).toBe("#123456");

    const b = await bloqueios.POST(req("/api/v1/bloqueios", "POST", { profissionalId: zeId, inicio: h("12:00"), fim: h("13:00"), motivo: "Almoço" }), p({}));
    expect(b.status).toBe(201);
    const blq = z.criarBloqueio201Schema.parse(await b.json());
    const lista = await bloqueios.GET(req(`/api/v1/bloqueios?de=${h("00:00")}&ate=${h("23:59")}`), p({}));
    expect(z.listarBloqueios200Schema.parse(await lista.json())).toHaveLength(1);
    expect((await bloqueio.DELETE(req(`/api/v1/bloqueios/${blq.id}`, "DELETE"), p({ id: blq.id }))).status).toBe(204);
  });

  it("agenda: horários livres, marcar, conflito 409, remarcar e status", async () => {
    const livres = await horariosLivres.GET(req(`/api/v1/horarios-livres?itemId=${itemId}&data=${DIA}&profissionalId=${zeId}`), p({}));
    const corpo = z.listarHorariosLivres200Schema.parse(await livres.json());
    expect(corpo.horarios[0]?.inicio).toBe(h("09:00"));

    const novo = { cliente: { nome: "João Silva", telefone: "(11) 99999-0000" }, profissionalId: zeId, itemId, inicio: h("09:00") };
    const r = await agendamentos.POST(req("/api/v1/agendamentos", "POST", novo), p({}));
    expect(r.status).toBe(201);
    agId = z.criarAgendamento201Schema.parse(await r.json()).id;

    const conflito = await agendamentos.POST(req("/api/v1/agendamentos", "POST", { ...novo, inicio: h("09:15") }), p({}));
    expect(conflito.status).toBe(409);
    const erro = z.criarAgendamento409Schema.parse(await conflito.json());
    expect(erro.codigo).toBe("horario_ocupado");
    expect(erro.sugestoes?.length).toBeGreaterThan(0);

    const fora = await agendamentos.POST(req("/api/v1/agendamentos", "POST", { ...novo, inicio: h("07:00") }), p({}));
    expect(fora.status).toBe(422);
    expect(z.criarAgendamento422Schema.parse(await fora.json()).codigo).toBe("fora_do_expediente");

    const lista = await agendamentos.GET(req(`/api/v1/agendamentos?de=${h("00:00")}&ate=${h("23:59")}`), p({}));
    expect(z.listarAgendamentos200Schema.parse(await lista.json())).toHaveLength(1);

    const rem = await remarcar.POST(req(`/api/v1/agendamentos/${agId}/remarcar`, "POST", { inicio: h("10:00") }), p({ id: agId }));
    expect(z.remarcarAgendamento200Schema.parse(await rem.json()).inicio).toBe(h("10:00"));

    const st = await status.POST(req(`/api/v1/agendamentos/${agId}/status`, "POST", { status: "confirmado" }), p({ id: agId }));
    expect(z.mudarStatusAgendamento200Schema.parse(await st.json()).status).toBe("confirmado");

    const invalido = await status.POST(req(`/api/v1/agendamentos/${agId}/status`, "POST", { status: "atendido" }), p({ id: agId }));
    expect(invalido.status).toBe(422);
  });

  it("id inexistente: 404", async () => {
    const id = "6f1e1b8e-8d4c-4b8e-9c1e-2a7b0c3d4e5f";
    const r = await status.POST(req(`/api/v1/agendamentos/${id}/status`, "POST", { status: "confirmado" }), p({ id }));
    expect(r.status).toBe(404);
  });

  it("negócio: tema com contraste e fuso válido", async () => {
    const ok = await negocio.PATCH(req("/api/v1/negocio", "PATCH", { nome: "Barbearia do Zé", tema: { primaria: "#7C3AED" } }), p({}));
    expect(z.atualizarNegocio200Schema.parse(await ok.json())).toMatchObject({ nome: "Barbearia do Zé", tema: { primaria: "#7c3aed" } });
    const ruim = await negocio.PATCH(req("/api/v1/negocio", "PATCH", { fuso: "Lua/Base" }), p({}));
    expect(ruim.status).toBe(400);
  });

  it("sair apaga o cookie", async () => {
    const r = await sessao.DELETE();
    expect(r.status).toBe(204);
    expect(r.headers.get("set-cookie")).toMatch(/suite_sessao=;/);
  });
});
