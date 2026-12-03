import { remarcarAgendamentoMutationRequestSchema, remarcarAgendamentoPathParamsSchema } from "@suite/cliente/zod";
import { remarcarAgendamento } from "@/agenda";
import { comSessao, json, lerCorpo } from "@/shared/lib/rota";

export const POST = comSessao<{ id: string }>(async (req, ctx, { params }) => {
  const { id } = remarcarAgendamentoPathParamsSchema.parse(params);
  const dados = await lerCorpo(req, remarcarAgendamentoMutationRequestSchema);
  return json(await remarcarAgendamento(ctx, id, { ...dados, inicio: new Date(dados.inicio) }));
});
