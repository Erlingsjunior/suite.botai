import { listarHorariosLivresQueryParamsSchema } from "@suite/cliente/zod";
import { listarHorariosLivres } from "@/agenda";
import { comSessao, json, lerBusca } from "@/shared/lib/rota";

export const GET = comSessao(async (req, ctx) => json(await listarHorariosLivres(ctx, lerBusca(req, listarHorariosLivresQueryParamsSchema))));
