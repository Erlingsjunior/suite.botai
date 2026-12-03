import { and, asc, eq, gt, lt } from "drizzle-orm";
import { comNegocio, ehConflitoDeHorario } from "@/db/contexto";
import type { Executor } from "@/db/conexao";
import { agendamentos, clientes, itens, negocios, profissionais } from "@/db/esquema";
import { registrarAuditoria } from "@/db/auditoria";
import { buscarServico, type ItemDto } from "@/catalogo";
import { buscarBloqueios, buscarExpediente, buscarProfissionais, type ProfissionalDto } from "@/equipe";
import { avisarDono } from "@/notificacoes";
import { ErroDominio, naoEncontrado, type SugestaoHorario } from "@/shared/lib/erros";
import type { Contexto } from "@/shared/lib/contexto";
import { dataLocal, limitesDoDia, somarMinutos } from "@/shared/utils/datas";
import { normalizarTelefone } from "@/shared/utils/telefone";
import {
  calcularHorariosLivres,
  expedienteEfetivo,
  ocupaAgenda,
  podeRemarcar,
  statusAposRemarcar,
  validarEncaixe,
  validarMudancaDeStatus,
  type Status,
} from "./regras";
import type { Intervalo } from "../utils/intervalos";

export type AgendamentoDto = {
  id: string;
  cliente: { id: string; nome: string; telefone: string | null };
  profissionalId: string;
  profissionalNome: string;
  profissionalCor: string;
  itemId: string;
  itemNome: string;
  inicio: string;
  fim: string;
  status: Status;
  origem: "painel" | "bot";
  precoCentavos: number;
};

export type HorariosLivresDto = { data: string; fuso: string; horarios: SugestaoHorario[] };

type Origem = "painel" | "bot";

const MENSAGENS_FORA = {
  no_passado: "Esse horário já passou",
  fora_do_expediente: "Fora do expediente do profissional",
  em_bloqueio: "O profissional está bloqueado nesse horário",
} as const;

// ─── Leitura ──────────────────────────────────────────────────────────────────

async function fusoDoNegocio(tx: Executor, negocioId: string): Promise<string> {
  const [n] = await tx.select({ fuso: negocios.fuso }).from(negocios).where(eq(negocios.id, negocioId));
  if (!n) throw naoEncontrado("Negócio");
  return n.fuso;
}

function selecaoAgendamento() {
  return {
    id: agendamentos.id,
    clienteId: clientes.id,
    clienteNome: clientes.nome,
    clienteTelefone: clientes.telefoneE164,
    profissionalId: agendamentos.profissionalId,
    profissionalNome: profissionais.nome,
    profissionalCor: profissionais.cor,
    itemId: agendamentos.itemId,
    itemNome: itens.nome,
    inicio: agendamentos.inicio,
    fim: agendamentos.fim,
    status: agendamentos.status,
    origem: agendamentos.origem,
    precoCentavos: agendamentos.precoCentavos,
  };
}

type LinhaAgendamento = {
  id: string;
  clienteId: string;
  clienteNome: string;
  clienteTelefone: string | null;
  profissionalId: string;
  profissionalNome: string;
  profissionalCor: string;
  itemId: string;
  itemNome: string;
  inicio: Date;
  fim: Date;
  status: Status;
  origem: Origem;
  precoCentavos: number;
};

function paraDto(l: LinhaAgendamento): AgendamentoDto {
  return {
    id: l.id,
    cliente: { id: l.clienteId, nome: l.clienteNome, telefone: l.clienteTelefone },
    profissionalId: l.profissionalId,
    profissionalNome: l.profissionalNome,
    profissionalCor: l.profissionalCor,
    itemId: l.itemId,
    itemNome: l.itemNome,
    inicio: l.inicio.toISOString(),
    fim: l.fim.toISOString(),
    status: l.status,
    origem: l.origem,
    precoCentavos: l.precoCentavos,
  };
}

function consultaBase(tx: Executor) {
  return tx
    .select(selecaoAgendamento())
    .from(agendamentos)
    .innerJoin(clientes, eq(clientes.id, agendamentos.clienteId))
    .innerJoin(profissionais, eq(profissionais.id, agendamentos.profissionalId))
    .innerJoin(itens, eq(itens.id, agendamentos.itemId));
}

async function buscarAgendamento(tx: Executor, negocioId: string, id: string): Promise<AgendamentoDto | null> {
  const [l] = await consultaBase(tx).where(and(eq(agendamentos.negocioId, negocioId), eq(agendamentos.id, id)));
  return l ? paraDto(l as LinhaAgendamento) : null;
}

/** Agendamentos que tocam [de, ate), de todos ou de um profissional. */
export async function listarAgendamentos(
  ctx: Contexto,
  filtro: { de: Date; ate: Date; profissionalId?: string },
): Promise<AgendamentoDto[]> {
  if (filtro.ate <= filtro.de) throw new ErroDominio("invalido", "O fim do período precisa ser depois do início");
  return comNegocio(ctx.db, ctx.negocioId, async (tx) => {
    const linhas = await consultaBase(tx)
      .where(
        and(
          eq(agendamentos.negocioId, ctx.negocioId),
          lt(agendamentos.inicio, filtro.ate),
          gt(agendamentos.fim, filtro.de),
          filtro.profissionalId ? eq(agendamentos.profissionalId, filtro.profissionalId) : undefined,
        ),
      )
      .orderBy(asc(agendamentos.inicio));
    return (linhas as LinhaAgendamento[]).map(paraDto);
  });
}

/** Intervalos ocupados de um profissional num período (para horários livres). */
async function ocupadosDoProfissional(
  tx: Executor,
  negocioId: string,
  profissionalId: string,
  de: Date,
  ate: Date,
  ignorarId?: string,
): Promise<Intervalo[]> {
  const linhas = await tx
    .select({ id: agendamentos.id, inicio: agendamentos.inicio, fim: agendamentos.fim, status: agendamentos.status })
    .from(agendamentos)
    .where(
      and(
        eq(agendamentos.negocioId, negocioId),
        eq(agendamentos.profissionalId, profissionalId),
        lt(agendamentos.inicio, ate),
        gt(agendamentos.fim, de),
      ),
    );
  return linhas
    .filter((l) => ocupaAgenda(l.status) && l.id !== ignorarId)
    .map((l) => ({ inicio: l.inicio, fim: l.fim }));
}

/** Tudo que a agenda precisa saber de um profissional num dia. */
async function agendaDoDia(tx: Executor, negocioId: string, profissionalId: string, data: string, fuso: string) {
  const { inicio, fim } = limitesDoDia(data, fuso);
  const [proprio, doNegocio, bloqueios] = await Promise.all([
    buscarExpediente(tx, negocioId, profissionalId),
    buscarExpediente(tx, negocioId, null),
    buscarBloqueios(tx, negocioId, inicio, fim, profissionalId),
  ]);
  return {
    limites: { inicio, fim },
    expediente: expedienteEfetivo(proprio, doNegocio),
    bloqueios: bloqueios.map((b) => ({ inicio: new Date(b.inicio), fim: new Date(b.fim) })),
  };
}

async function calcularLivres(
  tx: Executor,
  negocioId: string,
  e: { item: ItemDto; profissionais: ProfissionalDto[]; data: string; fuso: string; agora: Date; ignorarId?: string },
): Promise<SugestaoHorario[]> {
  const todos: SugestaoHorario[] = [];
  for (const p of e.profissionais) {
    if (!p.ativo || !p.itemIds.includes(e.item.id)) continue;
    const dia = await agendaDoDia(tx, negocioId, p.id, e.data, e.fuso);
    const ocupados = await ocupadosDoProfissional(tx, negocioId, p.id, dia.limites.inicio, dia.limites.fim, e.ignorarId);
    const livres = calcularHorariosLivres({
      data: e.data,
      fuso: e.fuso,
      duracaoMin: e.item.duracaoMin,
      expediente: dia.expediente,
      bloqueios: dia.bloqueios,
      ocupados,
      agora: e.agora,
    });
    todos.push(...livres.map((l) => ({ inicio: l.inicio.toISOString(), fim: l.fim.toISOString(), profissionalId: p.id })));
  }
  return todos.sort((a, b) => a.inicio.localeCompare(b.inicio));
}

/** Horários livres de verdade para um serviço num dia (de um profissional ou de todos que o fazem). */
export async function listarHorariosLivres(
  ctx: Contexto,
  q: { itemId: string; data: string; profissionalId?: string; ignorarAgendamentoId?: string },
): Promise<HorariosLivresDto> {
  return comNegocio(ctx.db, ctx.negocioId, async (tx) => {
    const fuso = await fusoDoNegocio(tx, ctx.negocioId);
    const item = await buscarServico(tx, ctx.negocioId, q.itemId);
    if (!item) throw naoEncontrado("Serviço");
    const lista = await buscarProfissionais(tx, ctx.negocioId, q.profissionalId ? [q.profissionalId] : undefined);
    if (q.profissionalId && lista.length === 0) throw naoEncontrado("Profissional");
    const horarios = item.ativo
      ? await calcularLivres(tx, ctx.negocioId, {
          item,
          profissionais: lista,
          data: q.data,
          fuso,
          agora: ctx.agora(),
          ignorarId: q.ignorarAgendamentoId,
        })
      : [];
    return { data: q.data, fuso, horarios };
  });
}

// ─── Escrita ──────────────────────────────────────────────────────────────────

/** Confere profissional, serviço e encaixe na agenda. Devolve o intervalo e o fuso. */
async function prepararHorario(
  tx: Executor,
  ctx: Contexto,
  e: { profissionalId: string; itemId: string; inicio: Date; duracaoMin?: number },
) {
  const fuso = await fusoDoNegocio(tx, ctx.negocioId);
  const [profissional] = await buscarProfissionais(tx, ctx.negocioId, [e.profissionalId]);
  if (!profissional) throw naoEncontrado("Profissional");
  if (!profissional.ativo) throw new ErroDominio("profissional_inativo", "Profissional inativo");
  const item = await buscarServico(tx, ctx.negocioId, e.itemId);
  if (!item) throw naoEncontrado("Serviço");
  if (!item.ativo) throw new ErroDominio("item_inativo", "Serviço desativado");
  if (!profissional.itemIds.includes(item.id))
    throw new ErroDominio("profissional_nao_faz_servico", `${profissional.nome} não faz ${item.nome}`);

  const intervalo = { inicio: e.inicio, fim: somarMinutos(e.inicio, e.duracaoMin ?? item.duracaoMin) };
  const data = dataLocal(e.inicio, fuso);
  const dia = await agendaDoDia(tx, ctx.negocioId, profissional.id, data, fuso);
  const motivo = validarEncaixe({
    intervalo,
    data,
    fuso,
    expediente: dia.expediente,
    bloqueios: dia.bloqueios,
    agora: ctx.agora(),
  });
  if (motivo) throw new ErroDominio(motivo, MENSAGENS_FORA[motivo]);
  return { fuso, data, intervalo, item, profissional };
}

/** Quando o banco recusa por conflito, responde 409 com até 6 sugestões do mesmo dia. */
async function erroDeConflito(
  ctx: Contexto,
  e: { itemId: string; profissionalId: string; inicio: Date; ignorarId?: string },
): Promise<ErroDominio> {
  let sugestoes: SugestaoHorario[] = [];
  try {
    sugestoes = await comNegocio(ctx.db, ctx.negocioId, async (tx) => {
      const fuso = await fusoDoNegocio(tx, ctx.negocioId);
      const item = await buscarServico(tx, ctx.negocioId, e.itemId);
      const lista = await buscarProfissionais(tx, ctx.negocioId, [e.profissionalId]);
      if (!item) return [];
      const livres = await calcularLivres(tx, ctx.negocioId, {
        item,
        profissionais: lista,
        data: dataLocal(e.inicio, fuso),
        fuso,
        agora: ctx.agora(),
        ignorarId: e.ignorarId,
      });
      // As mais próximas do horário pedido primeiro.
      return livres
        .sort((a, b) => Math.abs(Date.parse(a.inicio) - e.inicio.getTime()) - Math.abs(Date.parse(b.inicio) - e.inicio.getTime()))
        .slice(0, 6)
        .sort((a, b) => a.inicio.localeCompare(b.inicio));
    });
  } catch {
    // Sugestão é ajuda, não pode esconder o erro principal.
  }
  return new ErroDominio("horario_ocupado", "Horário ocupado", { sugestoes });
}

async function acharOuCriarCliente(tx: Executor, negocioId: string, dados: { nome: string; telefone?: string }, origem: Origem) {
  const telefone = normalizarTelefone(dados.telefone);
  if (dados.telefone?.trim() && !telefone) throw new ErroDominio("invalido", "Telefone inválido");
  if (telefone) {
    const [existente] = await tx
      .select({ id: clientes.id })
      .from(clientes)
      .where(and(eq(clientes.negocioId, negocioId), eq(clientes.telefoneE164, telefone)));
    if (existente) return { id: existente.id, novo: false };
  }
  const [novo] = await tx
    .insert(clientes)
    .values({ negocioId, nome: dados.nome.trim(), telefoneE164: telefone, origem: origem === "bot" ? "bot" : "manual" })
    .returning({ id: clientes.id });
  return { id: novo!.id, novo: true };
}

export type NovoAgendamento = {
  cliente: { nome: string; telefone?: string };
  profissionalId: string;
  itemId: string;
  inicio: Date;
};

/** Marca um horário. O banco garante que não há conflito (restrição `sem_conflito`). */
export async function criarAgendamento(ctx: Contexto, dados: NovoAgendamento, origem: Origem = "painel"): Promise<AgendamentoDto> {
  let criado: AgendamentoDto;
  try {
    criado = await comNegocio(ctx.db, ctx.negocioId, async (tx) => {
      const { intervalo, item, profissional } = await prepararHorario(tx, ctx, dados);
      const cliente = await acharOuCriarCliente(tx, ctx.negocioId, dados.cliente, origem);
      const [l] = await tx
        .insert(agendamentos)
        .values({
          negocioId: ctx.negocioId,
          clienteId: cliente.id,
          profissionalId: profissional.id,
          itemId: item.id,
          inicio: intervalo.inicio,
          fim: intervalo.fim,
          status: "marcado",
          origem,
          precoCentavos: item.precoCentavos,
        })
        .returning({ id: agendamentos.id });
      const dto = (await buscarAgendamento(tx, ctx.negocioId, l!.id))!;
      await registrarAuditoria(tx, {
        negocioId: ctx.negocioId,
        usuarioId: ctx.usuarioId,
        acao: "criar",
        entidade: "agendamento",
        entidadeId: dto.id,
        depois: dto,
      });
      return dto;
    });
  } catch (erro) {
    if (ehConflitoDeHorario(erro)) throw await erroDeConflito(ctx, dados);
    throw erro;
  }
  if (origem === "bot")
    await avisarDono({
      negocioId: ctx.negocioId,
      tipo: "agendamento_novo",
      titulo: `${criado.cliente.nome} marcou ${criado.itemNome}`,
      texto: `Com ${criado.profissionalNome}, pelo chatbot`,
      dados: { agendamentoId: criado.id, inicio: criado.inicio },
    });
  return criado;
}

/** Muda o horário (e, se pedido, o profissional). O status volta para "marcado". */
export async function remarcarAgendamento(
  ctx: Contexto,
  id: string,
  dados: { inicio: Date; profissionalId?: string },
): Promise<AgendamentoDto> {
  let alvo: { itemId: string; profissionalId: string } | null = null;
  try {
    const { antes, depois } = await comNegocio(ctx.db, ctx.negocioId, async (tx) => {
      const antes = await buscarAgendamento(tx, ctx.negocioId, id);
      if (!antes) throw naoEncontrado("Agendamento");
      if (!podeRemarcar(antes.status))
        throw new ErroDominio("nao_pode_remarcar", `Agendamento ${antes.status} não pode ser remarcado`);
      const profissionalId = dados.profissionalId ?? antes.profissionalId;
      alvo = { itemId: antes.itemId, profissionalId };
      const duracaoMin = Math.round((Date.parse(antes.fim) - Date.parse(antes.inicio)) / 60_000);
      const { intervalo } = await prepararHorario(tx, ctx, { profissionalId, itemId: antes.itemId, inicio: dados.inicio, duracaoMin });
      await tx
        .update(agendamentos)
        .set({
          inicio: intervalo.inicio,
          fim: intervalo.fim,
          profissionalId,
          status: statusAposRemarcar(),
          atualizadoEm: ctx.agora(),
        })
        .where(and(eq(agendamentos.negocioId, ctx.negocioId), eq(agendamentos.id, id)));
      const depois = (await buscarAgendamento(tx, ctx.negocioId, id))!;
      await registrarAuditoria(tx, {
        negocioId: ctx.negocioId,
        usuarioId: ctx.usuarioId,
        acao: "remarcar",
        entidade: "agendamento",
        entidadeId: id,
        antes,
        depois,
      });
      return { antes, depois };
    });
    if (antes.origem === "bot")
      await avisarDono({
        negocioId: ctx.negocioId,
        tipo: "agendamento_remarcado",
        titulo: `${depois.cliente.nome} foi remarcado`,
        texto: `${depois.itemNome} com ${depois.profissionalNome}`,
        dados: { agendamentoId: id, de: antes.inicio, para: depois.inicio },
      });
    return depois;
  } catch (erro) {
    if (ehConflitoDeHorario(erro) && alvo) {
      const a = alvo as { itemId: string; profissionalId: string };
      throw await erroDeConflito(ctx, { ...a, inicio: dados.inicio, ignorarId: id });
    }
    throw erro;
  }
}

/** marcado → confirmado → chegou → atendido; faltou / cancelado. */
export async function mudarStatusAgendamento(ctx: Contexto, id: string, novo: Status): Promise<AgendamentoDto> {
  try {
    const { antes, depois } = await comNegocio(ctx.db, ctx.negocioId, async (tx) => {
      const antes = await buscarAgendamento(tx, ctx.negocioId, id);
      if (!antes) throw naoEncontrado("Agendamento");
      const r = validarMudancaDeStatus(antes.status, novo, new Date(antes.inicio), ctx.agora());
      if (!r.ok)
        throw new ErroDominio(
          "transicao_invalida",
          r.motivo === "ainda_nao_comecou"
            ? "Só dá para marcar falta depois do horário"
            : `Não dá para ir de "${antes.status}" para "${novo}"`,
        );
      await tx
        .update(agendamentos)
        .set({ status: novo, atualizadoEm: ctx.agora() })
        .where(and(eq(agendamentos.negocioId, ctx.negocioId), eq(agendamentos.id, id)));
      const depois = (await buscarAgendamento(tx, ctx.negocioId, id))!;
      await registrarAuditoria(tx, {
        negocioId: ctx.negocioId,
        usuarioId: ctx.usuarioId,
        acao: "mudar_status",
        entidade: "agendamento",
        entidadeId: id,
        antes: { status: antes.status },
        depois: { status: novo },
      });
      return { antes, depois };
    });
    if (antes.origem === "bot" && novo === "cancelado")
      await avisarDono({
        negocioId: ctx.negocioId,
        tipo: "agendamento_cancelado",
        titulo: `${depois.cliente.nome} cancelado`,
        texto: `${depois.itemNome} com ${depois.profissionalNome}`,
        dados: { agendamentoId: id },
      });
    return depois;
  } catch (erro) {
    // Voltar de "faltou"/"cancelado" não existe; mas, se existisse, o banco ainda barraria o conflito.
    if (ehConflitoDeHorario(erro)) throw new ErroDominio("horario_ocupado", "Horário ocupado");
    throw erro;
  }
}

