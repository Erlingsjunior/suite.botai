/** 📅 Agenda: o que outros domínios (e as rotas) podem usar. */
export {
  listarAgendamentos,
  listarHorariosLivres,
  criarAgendamento,
  remarcarAgendamento,
  mudarStatusAgendamento,
  type AgendamentoDto,
  type HorariosLivresDto,
  type NovoAgendamento,
} from "./server/agendamentos";
export { proximosStatus, podeRemarcar, STATUS_ATIVOS, type Status } from "./server/regras";
