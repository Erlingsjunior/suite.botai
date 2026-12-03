import { criarItemMutationRequestSchema } from "@suite/cliente/zod";
import { criarItem, listarItens } from "@/catalogo";
import { comSessao, json, lerCorpo } from "@/shared/lib/rota";

export const GET = comSessao(async (_req, ctx) => json(await listarItens(ctx)));
export const POST = comSessao(async (req, ctx) => json(await criarItem(ctx, await lerCorpo(req, criarItemMutationRequestSchema)), 201));
