import { and, asc, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";
import { comNegocio } from "@/db/contexto";
import type { Executor } from "@/db/conexao";
import { bloqueios, expedientes, itens, profissionais, profissionalServicos } from "@/db/esquema";
import { registrarAuditoria } from "@/db/auditoria";
import { exigirPapel, PODE_CONFIGURAR_EQUIPE } from "@/auth";
import { ErroDominio, naoEncontrado } from "@/shared/lib/erros";
import type { Contexto } from "@/shared/lib/contexto";
import { validarFaixas } from "../utils/faixas";

export type ProfissionalDto = { id: string; nome: string; cor: string; ativo: boolean; itemIds: string[] };
export type ExpedienteDto = { diaSemana: number; inicio: string; fim: string };
export type BloqueioDto = { id: string; profissionalId: string | null; inicio: string; fim: string; motivo: string };

const MENSAGEM_FAIXA = {
  hora_invalida: "Hora inválida no expediente",
  fim_antes_do_inicio: "No expediente, o fim precisa ser depois do início",
  sobreposicao: "Faixas do mesmo dia se sobrepõem",
} as const;

const CORES = ["#0e7490", "#7c3aed", "#c2410c", "#15803d", "#be185d", "#1d4ed8", "#a16207", "#4d7c0f"];

// ─── Consultas usadas dentro de uma transação (inclusive pela agenda) ─────────

export async function buscarProfissionais(tx: Executor, negocioId: string, ids?: string[]): Promise<ProfissionalDto[]> {
  const filtro = ids
    ? and(eq(profissionais.negocioId, negocioId), inArray(profissionais.id, ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]))
    : eq(profissionais.negocioId, negocioId);
  const linhas = await tx.select().from(profissionais).where(filtro).orderBy(asc(profissionais.nome));
  if (linhas.length === 0) return [];
  const servicos = await tx
    .select({ profissionalId: profissionalServicos.profissionalId, itemId: profissionalServicos.itemId })
    .from(profissionalServicos)
    .where(
      and(
        eq(profissionalServicos.negocioId, negocioId),
        inArray(
          profissionalServicos.profissionalId,
          linhas.map((l) => l.id),
        ),
      ),
    );
  return linhas.map((l) => ({
    id: l.id,
    nome: l.nome,
    cor: l.cor,
    ativo: l.ativo,
    itemIds: servicos.filter((s) => s.profissionalId === l.id).map((s) => s.itemId),
  }));
}

const hhmm = (t: string) => t.slice(0, 5);

/** Expediente do profissional; com `profissionalId` nulo, o do negócio todo. */
export async function buscarExpediente(tx: Executor, negocioId: string, profissionalId: string | null): Promise<ExpedienteDto[]> {
  const linhas = await tx
    .select()
    .from(expedientes)
    .where(
      and(
        eq(expedientes.negocioId, negocioId),
        profissionalId ? eq(expedientes.profissionalId, profissionalId) : isNull(expedientes.profissionalId),
      ),
    )
    .orderBy(asc(expedientes.diaSemana), asc(expedientes.inicio));
  return linhas.map((l) => ({
    diaSemana: l.diaSemana,
    inicio: hhmm(l.inicio),
    fim: l.fim.startsWith("24:00") ? "24:00" : hhmm(l.fim),
  }));
}

function paraBloqueioDto(l: typeof bloqueios.$inferSelect): BloqueioDto {
  return {
    id: l.id,
    profissionalId: l.profissionalId,
    inicio: l.inicio.toISOString(),
    fim: l.fim.toISOString(),
    motivo: l.motivo,
  };
}

/**
 * Bloqueios que tocam [de, ate). Com `profissionalId`, traz os dele e os de todos.
 */
export async function buscarBloqueios(
  tx: Executor,
  negocioId: string,
  de: Date,
  ate: Date,
  profissionalId?: string,
): Promise<BloqueioDto[]> {
  const linhas = await tx
    .select()
    .from(bloqueios)
    .where(
      and(
        eq(bloqueios.negocioId, negocioId),
        lt(bloqueios.inicio, ate),
        gt(bloqueios.fim, de),
        profissionalId ? or(eq(bloqueios.profissionalId, profissionalId), isNull(bloqueios.profissionalId)) : undefined,
      ),
    )
    .orderBy(asc(bloqueios.inicio));
  return linhas.map(paraBloqueioDto);
}

async function garantirServicosDoNegocio(tx: Executor, negocioId: string, itemIds: string[]) {
  if (itemIds.length === 0) return;
  const achados = await tx
    .select({ id: itens.id })
    .from(itens)
    .where(and(eq(itens.negocioId, negocioId), inArray(itens.id, itemIds), eq(itens.tipo, "servico")));
  if (achados.length !== new Set(itemIds).size) throw new ErroDominio("invalido", "Serviço inexistente na lista");
}

async function trocarServicos(tx: Executor, negocioId: string, profissionalId: string, itemIds: string[]) {
  const unicos = [...new Set(itemIds)];
  await garantirServicosDoNegocio(tx, negocioId, unicos);
  await tx
    .delete(profissionalServicos)
    .where(and(eq(profissionalServicos.negocioId, negocioId), eq(profissionalServicos.profissionalId, profissionalId)));
  if (unicos.length)
    await tx.insert(profissionalServicos).values(unicos.map((itemId) => ({ negocioId, profissionalId, itemId })));
}

// ─── Casos de uso do painel ───────────────────────────────────────────────────

export async function listarProfissionais(ctx: Contexto): Promise<ProfissionalDto[]> {
  return comNegocio(ctx.db, ctx.negocioId, (tx) => buscarProfissionais(tx, ctx.negocioId));
}

export async function criarProfissional(
  ctx: Contexto,
  dados: { nome: string; cor?: string; itemIds?: string[] },
): Promise<ProfissionalDto> {
  exigirPapel(ctx, PODE_CONFIGURAR_EQUIPE);
  return comNegocio(ctx.db, ctx.negocioId, async (tx) => {
    const existentes = await buscarProfissionais(tx, ctx.negocioId);
    const cor = dados.cor ?? CORES[existentes.length % CORES.length]!;
    const [l] = await tx
      .insert(profissionais)
      .values({ negocioId: ctx.negocioId, nome: dados.nome.trim(), cor })
      .returning();
    await trocarServicos(tx, ctx.negocioId, l!.id, dados.itemIds ?? []);
    const [dto] = await buscarProfissionais(tx, ctx.negocioId, [l!.id]);
    await registrarAuditoria(tx, {
      negocioId: ctx.negocioId,
      usuarioId: ctx.usuarioId,
      acao: "criar",
      entidade: "profissional",
      entidadeId: l!.id,
      depois: dto,
    });
    return dto!;
  });
}

export async function atualizarProfissional(
  ctx: Contexto,
  id: string,
  dados: Partial<{ nome: string; cor: string; ativo: boolean; itemIds: string[] }>,
): Promise<ProfissionalDto> {
  exigirPapel(ctx, PODE_CONFIGURAR_EQUIPE);
  return comNegocio(ctx.db, ctx.negocioId, async (tx) => {
    const [antes] = await buscarProfissionais(tx, ctx.negocioId, [id]);
    if (!antes) throw naoEncontrado("Profissional");
    const campos = {
      ...(dados.nome !== undefined ? { nome: dados.nome.trim() } : {}),
      ...(dados.cor !== undefined ? { cor: dados.cor } : {}),
      ...(dados.ativo !== undefined ? { ativo: dados.ativo } : {}),
    };
    if (Object.keys(campos).length)
      await tx
        .update(profissionais)
        .set(campos)
        .where(and(eq(profissionais.negocioId, ctx.negocioId), eq(profissionais.id, id)));
    if (dados.itemIds) await trocarServicos(tx, ctx.negocioId, id, dados.itemIds);
    const [depois] = await buscarProfissionais(tx, ctx.negocioId, [id]);
    await registrarAuditoria(tx, {
      negocioId: ctx.negocioId,
      usuarioId: ctx.usuarioId,
      acao: "atualizar",
      entidade: "profissional",
      entidadeId: id,
      antes,
      depois,
    });
    return depois!;
  });
}

export async function listarExpedientes(ctx: Contexto, profissionalId: string): Promise<ExpedienteDto[]> {
  return comNegocio(ctx.db, ctx.negocioId, async (tx) => {
    const [p] = await buscarProfissionais(tx, ctx.negocioId, [profissionalId]);
    if (!p) throw naoEncontrado("Profissional");
    return buscarExpediente(tx, ctx.negocioId, profissionalId);
  });
}

/** Substitui o expediente semanal inteiro do profissional. */
export async function salvarExpedientes(ctx: Contexto, profissionalId: string, faixas: ExpedienteDto[]): Promise<ExpedienteDto[]> {
  exigirPapel(ctx, PODE_CONFIGURAR_EQUIPE);
  const problema = validarFaixas(faixas);
  if (problema) throw new ErroDominio("invalido", MENSAGEM_FAIXA[problema], { detalhes: { problema } });
  return comNegocio(ctx.db, ctx.negocioId, async (tx) => {
    const [p] = await buscarProfissionais(tx, ctx.negocioId, [profissionalId]);
    if (!p) throw naoEncontrado("Profissional");
    const antes = await buscarExpediente(tx, ctx.negocioId, profissionalId);
    await tx
      .delete(expedientes)
      .where(and(eq(expedientes.negocioId, ctx.negocioId), eq(expedientes.profissionalId, profissionalId)));
    if (faixas.length)
      await tx.insert(expedientes).values(
        faixas.map((f) => ({
          negocioId: ctx.negocioId,
          profissionalId,
          diaSemana: f.diaSemana,
          inicio: f.inicio,
          fim: f.fim === "24:00" ? "24:00:00" : f.fim,
        })),
      );
    const depois = await buscarExpediente(tx, ctx.negocioId, profissionalId);
    await registrarAuditoria(tx, {
      negocioId: ctx.negocioId,
      usuarioId: ctx.usuarioId,
      acao: "salvar_expediente",
      entidade: "profissional",
      entidadeId: profissionalId,
      antes,
      depois,
    });
    return depois;
  });
}

export async function listarBloqueios(ctx: Contexto, de: Date, ate: Date): Promise<BloqueioDto[]> {
  return comNegocio(ctx.db, ctx.negocioId, (tx) => buscarBloqueios(tx, ctx.negocioId, de, ate));
}

export async function criarBloqueio(
  ctx: Contexto,
  dados: { profissionalId?: string | null; inicio: Date; fim: Date; motivo: string },
): Promise<BloqueioDto> {
  exigirPapel(ctx, PODE_CONFIGURAR_EQUIPE);
  if (dados.fim <= dados.inicio) throw new ErroDominio("invalido", "O fim do bloqueio precisa ser depois do início");
  return comNegocio(ctx.db, ctx.negocioId, async (tx) => {
    if (dados.profissionalId) {
      const [p] = await buscarProfissionais(tx, ctx.negocioId, [dados.profissionalId]);
      if (!p) throw naoEncontrado("Profissional");
    }
    const [l] = await tx
      .insert(bloqueios)
      .values({
        negocioId: ctx.negocioId,
        profissionalId: dados.profissionalId ?? null,
        inicio: dados.inicio,
        fim: dados.fim,
        motivo: dados.motivo.trim(),
      })
      .returning();
    const dto = paraBloqueioDto(l!);
    await registrarAuditoria(tx, {
      negocioId: ctx.negocioId,
      usuarioId: ctx.usuarioId,
      acao: "criar",
      entidade: "bloqueio",
      entidadeId: dto.id,
      depois: dto,
    });
    return dto;
  });
}

export async function removerBloqueio(ctx: Contexto, id: string): Promise<void> {
  exigirPapel(ctx, PODE_CONFIGURAR_EQUIPE);
  await comNegocio(ctx.db, ctx.negocioId, async (tx) => {
    const [l] = await tx
      .delete(bloqueios)
      .where(and(eq(bloqueios.negocioId, ctx.negocioId), eq(bloqueios.id, id)))
      .returning();
    if (!l) throw naoEncontrado("Bloqueio");
    await registrarAuditoria(tx, {
      negocioId: ctx.negocioId,
      usuarioId: ctx.usuarioId,
      acao: "remover",
      entidade: "bloqueio",
      entidadeId: id,
      antes: paraBloqueioDto(l),
    });
  });
}
