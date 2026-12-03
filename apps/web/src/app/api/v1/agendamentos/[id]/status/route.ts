import { mudarStatusAgendamentoMutationRequestSchema, mudarStatusAgendamentoPathParamsSchema } from "@suite/cliente/zod";
import { mudarStatusAgendamento } from "@/agenda";
import { comSessao, json, lerCorpo } from "@/shared/lib/rota";

export const POST = comSessao<{ id: string }>(async (req, ctx, { params }) => {
  const { id } = mudarStatusAgendamentoPathParamsSchema.parse(params);
  const { status } = await lerCorpo(req, mudarStatusAgendamentoMutationRequestSchema);
  return json(await mudarStatusAgendamento(ctx, id, status));
});
