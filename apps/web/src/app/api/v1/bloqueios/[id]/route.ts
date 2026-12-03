import { removerBloqueioPathParamsSchema } from "@suite/cliente/zod";
import { removerBloqueio } from "@/equipe";
import { comSessao, semConteudo } from "@/shared/lib/rota";

export const DELETE = comSessao<{ id: string }>(async (_req, ctx, { params }) => {
  const { id } = removerBloqueioPathParamsSchema.parse(params);
  await removerBloqueio(ctx, id);
  return semConteudo();
});
