/**
 * 🔔 Avisos ao dono do negócio.
 *
 * Ponto único: `avisarDono`. Nenhum domínio sabe por onde o aviso sai.
 * O canal previsto é o chat do app Tagged (integração estudada em outra sessão);
 * WhatsApp fica só para atendimento de clientes. Nesta fase nada é enviado de verdade:
 * o canal padrão só registra o aviso (e escreve no console em desenvolvimento).
 */

export type TipoAviso =
  | "agendamento_novo"
  | "agendamento_remarcado"
  | "agendamento_cancelado"
  | "cliente_novo"
  | "atendimento_humano"
  | "reposicao_estoque";

export type Aviso = {
  negocioId: string;
  tipo: TipoAviso;
  titulo: string;
  texto: string;
  /** Link para abrir no painel (ex.: /agenda?agendamento=...). */
  link?: string;
  dados?: Record<string, unknown>;
};

export type ResultadoAviso = { enviado: boolean; canal: string; motivo?: string };

/** Um canal de saída (Tagged, push do FCM, e-mail…). */
export interface CanalDeAvisos {
  readonly nome: string;
  enviar(aviso: Aviso): Promise<ResultadoAviso>;
}

/** Guarda os avisos em memória. Padrão em desenvolvimento e nos testes. */
export class CanalRegistro implements CanalDeAvisos {
  readonly nome = "registro";
  readonly enviados: Aviso[] = [];
  constructor(private readonly escreverNoConsole = false) {}
  async enviar(aviso: Aviso): Promise<ResultadoAviso> {
    this.enviados.push(aviso);
    if (this.escreverNoConsole) console.info(`[aviso ao dono] ${aviso.tipo}: ${aviso.titulo}`);
    return { enviado: false, canal: this.nome, motivo: "somente_registro" };
  }
}

/**
 * Chat do app Tagged. Ainda não ligado: falta a integração (ver sessão sobre o Tagged).
 * Quando ligar, a chave vem do `.env` (TAGGED_*), nunca do código.
 */
export class CanalTagged implements CanalDeAvisos {
  readonly nome = "tagged";
  async enviar(_aviso: Aviso): Promise<ResultadoAviso> {
    return { enviado: false, canal: this.nome, motivo: "nao_configurado" };
  }
}

let canal: CanalDeAvisos = new CanalRegistro(process.env.NODE_ENV === "development");

/** Troca o canal (testes, ou quando a integração com o Tagged existir). */
export function definirCanalDeAvisos(novo: CanalDeAvisos) {
  canal = novo;
}

/**
 * Avisa o dono. Nunca derruba a operação que pediu o aviso: se o canal falhar,
 * o erro é registrado e a vida segue.
 */
export async function avisarDono(aviso: Aviso): Promise<ResultadoAviso> {
  try {
    return await canal.enviar(aviso);
  } catch (erro) {
    console.error("[aviso ao dono] falhou", erro);
    return { enviado: false, canal: canal.nome, motivo: "erro" };
  }
}
