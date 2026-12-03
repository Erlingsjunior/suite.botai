/** Códigos de erro do contrato (schema `Erro` em packages/contrato/openapi.yaml). */
export type CodigoErro =
  | "nao_autenticado"
  | "proibido"
  | "invalido"
  | "nao_encontrado"
  | "horario_ocupado"
  | "fora_do_expediente"
  | "em_bloqueio"
  | "no_passado"
  | "transicao_invalida"
  | "nao_pode_remarcar"
  | "profissional_nao_faz_servico"
  | "profissional_inativo"
  | "item_inativo"
  | "interno";

export const STATUS_HTTP: Record<CodigoErro, number> = {
  nao_autenticado: 401,
  proibido: 403,
  invalido: 400,
  nao_encontrado: 404,
  horario_ocupado: 409,
  fora_do_expediente: 422,
  em_bloqueio: 422,
  no_passado: 422,
  transicao_invalida: 422,
  nao_pode_remarcar: 422,
  profissional_nao_faz_servico: 422,
  profissional_inativo: 422,
  item_inativo: 422,
  interno: 500,
};

export type SugestaoHorario = { inicio: string; fim: string; profissionalId: string };

/** Erro de regra de negócio: vira a resposta `Erro` do contrato com o status certo. */
export class ErroDominio extends Error {
  constructor(
    readonly codigo: CodigoErro,
    mensagem: string,
    readonly extras: { detalhes?: unknown; sugestoes?: SugestaoHorario[] } = {},
  ) {
    super(mensagem);
    this.name = "ErroDominio";
  }

  get status() {
    return STATUS_HTTP[this.codigo];
  }

  paraResposta() {
    return {
      codigo: this.codigo,
      mensagem: this.message,
      ...(this.extras.detalhes !== undefined ? { detalhes: this.extras.detalhes } : {}),
      ...(this.extras.sugestoes ? { sugestoes: this.extras.sugestoes } : {}),
    };
  }
}

export const naoEncontrado = (oQue: string) => new ErroDominio("nao_encontrado", `${oQue} não encontrado`);
