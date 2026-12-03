import {
  listarExpedientesPathParamsSchema,
  salvarExpedientesMutationRequestSchema,
  salvarExpedientesPathParamsSchema,
} from "@suite/cliente/zod";
import { listarExpedientes, salvarExpedientes } from "@/equipe";
import { comSessao, json, lerCorpo } from "@/shared/lib/rota";

export const GET = comSessao<{ id: string }>(async (_req, ctx, { params }) => {
  const { id } = listarExpedientesPathParamsSchema.parse(params);
  return json(await listarExpedientes(ctx, id));
});

export const PUT = comSessao<{ id: string }>(async (req, ctx, { params }) => {
  const { id } = salvarExpedientesPathParamsSchema.parse(params);
  const { expedientes } = await lerCorpo(req, salvarExpedientesMutationRequestSchema);
  return json(await salvarExpedientes(ctx, id, expedientes));
});
