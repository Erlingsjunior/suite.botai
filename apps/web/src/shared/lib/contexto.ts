import type { Banco } from "@/db/conexao";

export type Papel = "dono" | "gerente" | "funcionario";

/** Quem está pedindo, de qual negócio, e o relógio (injetável nos testes). */
export type Contexto = {
  db: Banco;
  negocioId: string;
  usuarioId: string | null;
  papel: Papel;
  agora: () => Date;
};
