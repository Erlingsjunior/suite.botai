import { criarProfissionalMutationRequestSchema } from "@suite/cliente/zod";
import { criarProfissional, listarProfissionais } from "@/equipe";
import { comSessao, json, lerCorpo } from "@/shared/lib/rota";

export const GET = comSessao(async (_req, ctx) => json(await listarProfissionais(ctx)));
export const POST = comSessao(async (req, ctx) =>
  json(await criarProfissional(ctx, await lerCorpo(req, criarProfissionalMutationRequestSchema)), 201),
);
