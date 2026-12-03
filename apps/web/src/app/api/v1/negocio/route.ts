import { atualizarNegocioMutationRequestSchema } from "@suite/cliente/zod";
import { atualizarNegocio } from "@/tenant";
import { comSessao, json, lerCorpo } from "@/shared/lib/rota";

export const PATCH = comSessao(async (req, ctx) => json(await atualizarNegocio(ctx, await lerCorpo(req, atualizarNegocioMutationRequestSchema))));
