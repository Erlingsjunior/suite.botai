import { abrirBanco, type Banco } from "@/db/conexao";
import { comoSistema } from "@/db/contexto";
import { itens, membros, negocios, usuarios } from "@/db/esquema";
import type { Contexto, Papel } from "@/shared/lib/contexto";

/** Postgres de verdade (PGlite em memória), com as migrações rodadas. Um por arquivo de teste. */
export async function bancoDeTeste() {
  return abrirBanco({ pasta: "memory://" });
}

let contador = 0;

/** Cria um negócio com um usuário dono e dois serviços. */
export async function criarNegocioDeTeste(db: Banco, opcoes: { fuso?: string; papel?: Papel } = {}) {
  contador++;
  return comoSistema(db, async (tx) => {
    const [n] = await tx
      .insert(negocios)
      .values({ nome: `Negócio ${contador}`, slug: `negocio-${contador}-${Date.now()}`, fuso: opcoes.fuso ?? "America/Sao_Paulo" })
      .returning();
    const [u] = await tx
      .insert(usuarios)
      .values({ firebaseUid: `uid-${contador}-${Date.now()}`, email: `u${contador}@teste.local`, nome: `Usuário ${contador}` })
      .returning();
    await tx.insert(membros).values({ negocioId: n!.id, usuarioId: u!.id, papel: opcoes.papel ?? "dono" });
    const [corte, barba] = await tx
      .insert(itens)
      .values([
        { negocioId: n!.id, tipo: "servico", nome: "Corte", precoCentavos: 4500, duracaoMin: 30 },
        { negocioId: n!.id, tipo: "servico", nome: "Barba", precoCentavos: 3500, duracaoMin: 45 },
      ])
      .returning();
    return { negocioId: n!.id, usuarioId: u!.id, corte: corte!, barba: barba! };
  });
}

/** Contexto com relógio fixo. */
export function contextoDeTeste(
  db: Banco,
  negocioId: string,
  usuarioId: string | null,
  agora: Date,
  papel: Papel = "dono",
): Contexto {
  return { db, negocioId, usuarioId, papel, agora: () => agora };
}
