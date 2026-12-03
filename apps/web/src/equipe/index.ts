/** 🧑‍🔧 Equipe: profissionais, expedientes e bloqueios. O que outros domínios podem usar. */
export {
  buscarProfissionais,
  buscarExpediente,
  buscarBloqueios,
  listarProfissionais,
  criarProfissional,
  atualizarProfissional,
  listarExpedientes,
  salvarExpedientes,
  listarBloqueios,
  criarBloqueio,
  removerBloqueio,
  type ProfissionalDto,
  type ExpedienteDto,
  type BloqueioDto,
} from "./server/profissionais";
export { validarFaixas, type ProblemaFaixa } from "./utils/faixas";
