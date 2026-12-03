import { eq } from "drizzle-orm";
import type { Banco } from "./conexao";
import { comoSistema } from "./contexto";
import { itens, membros, negocios, usuarios } from "./esquema";

/** Usuário de teste do modo de desenvolvimento (não existe no Firebase). */
export const USUARIO_TESTE = {
  firebaseUid: "dev-usuario-teste",
  email: "teste@suite.local",
  nome: "Usuário de Teste",
} as const;

export const NEGOCIO_TESTE = { nome: "Negócio de Teste", slug: "negocio-de-teste" } as const;

/**
 * Cria, uma vez só, o negócio e o usuário de teste (dono) com dois serviços.
 * Profissionais e expediente ficam para cadastrar pela tela.
 */
export async function semearDesenvolvimento(db: Banco): Promise<{ negocioId: string; usuarioId: string }> {
  return comoSistema(db, async (tx) => {
    let [negocio] = await tx.select().from(negocios).where(eq(negocios.slug, NEGOCIO_TESTE.slug));
    if (!negocio) {
      [negocio] = await tx
        .insert(negocios)
        .values({ nome: NEGOCIO_TESTE.nome, slug: NEGOCIO_TESTE.slug, plano: "bot_agenda" })
        .returning();
      await tx.insert(itens).values([
        { negocioId: negocio!.id, tipo: "servico", nome: "Corte", descricao: "Corte de cabelo", precoCentavos: 4500, duracaoMin: 30 },
        { negocioId: negocio!.id, tipo: "servico", nome: "Barba", descricao: "Barba com toalha quente", precoCentavos: 3500, duracaoMin: 30 },
        { negocioId: negocio!.id, tipo: "servico", nome: "Corte + Barba", descricao: "", precoCentavos: 7000, duracaoMin: 60 },
      ]);
    }
    let [usuario] = await tx.select().from(usuarios).where(eq(usuarios.firebaseUid, USUARIO_TESTE.firebaseUid));
    if (!usuario) {
      [usuario] = await tx.insert(usuarios).values({ ...USUARIO_TESTE }).returning();
    }
    await tx
      .insert(membros)
      .values({ negocioId: negocio!.id, usuarioId: usuario!.id, papel: "dono" })
      .onConflictDoNothing();
    return { negocioId: negocio!.id, usuarioId: usuario!.id };
  });
}
