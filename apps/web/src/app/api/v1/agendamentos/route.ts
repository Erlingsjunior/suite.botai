import { criarAgendamentoMutationRequestSchema, listarAgendamentosQueryParamsSchema } from "@suite/cliente/zod";
import { criarAgendamento, listarAgendamentos } from "@/agenda";
import { comSessao, json, lerBusca, lerCorpo } from "@/shared/lib/rota";

export const GET = comSessao(async (req, ctx) => {
  const q = lerBusca(req, listarAgendamentosQueryParamsSchema);
  return json(await listarAgendamentos(ctx, { de: new Date(q.de), ate: new Date(q.ate), profissionalId: q.profissionalId }));
});

export const POST = comSessao(async (req, ctx) => {
  const dados = await lerCorpo(req, criarAgendamentoMutationRequestSchema);
  return json(await criarAgendamento(ctx, { ...dados, inicio: new Date(dados.inicio) }, "painel"), 201);
});
