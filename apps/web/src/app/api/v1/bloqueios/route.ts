import { criarBloqueioMutationRequestSchema, listarBloqueiosQueryParamsSchema } from "@suite/cliente/zod";
import { criarBloqueio, listarBloqueios } from "@/equipe";
import { comSessao, json, lerBusca, lerCorpo } from "@/shared/lib/rota";

export const GET = comSessao(async (req, ctx) => {
  const { de, ate } = lerBusca(req, listarBloqueiosQueryParamsSchema);
  return json(await listarBloqueios(ctx, new Date(de), new Date(ate)));
});

export const POST = comSessao(async (req, ctx) => {
  const dados = await lerCorpo(req, criarBloqueioMutationRequestSchema);
  return json(
    await criarBloqueio(ctx, { ...dados, inicio: new Date(dados.inicio), fim: new Date(dados.fim) }),
    201,
  );
});
