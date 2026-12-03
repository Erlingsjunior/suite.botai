import { atualizarItemMutationRequestSchema, atualizarItemPathParamsSchema } from "@suite/cliente/zod";
import { atualizarItem } from "@/catalogo";
import { comSessao, json, lerCorpo } from "@/shared/lib/rota";

export const PATCH = comSessao<{ id: string }>(async (req, ctx, { params }) => {
  const { id } = atualizarItemPathParamsSchema.parse(params);
  return json(await atualizarItem(ctx, id, await lerCorpo(req, atualizarItemMutationRequestSchema)));
});
