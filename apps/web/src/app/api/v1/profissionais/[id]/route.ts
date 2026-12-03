import { atualizarProfissionalMutationRequestSchema, atualizarProfissionalPathParamsSchema } from "@suite/cliente/zod";
import { atualizarProfissional } from "@/equipe";
import { comSessao, json, lerCorpo } from "@/shared/lib/rota";

export const PATCH = comSessao<{ id: string }>(async (req, ctx, { params }) => {
  const { id } = atualizarProfissionalPathParamsSchema.parse(params);
  return json(await atualizarProfissional(ctx, id, await lerCorpo(req, atualizarProfissionalMutationRequestSchema)));
});
