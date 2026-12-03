import { create } from "zustand";
import type { Visao } from "../utils/periodo";

export type DialogoAgenda =
  | { tipo: "novo"; data?: string; hora?: string; profissionalId?: string }
  | { tipo: "detalhes"; agendamentoId: string }
  | { tipo: "remarcar"; agendamentoId: string }
  | null;

type EstadoAgenda = {
  visao: Visao;
  /** Dia de referência (YYYY-MM-DD no fuso do negócio). Vazio até a tela saber o "hoje" do negócio. */
  data: string;
  profissionalId: string | null;
  mostrarCancelados: boolean;
  dialogo: DialogoAgenda;
  mudarVisao: (v: Visao) => void;
  irPara: (data: string) => void;
  filtrarProfissional: (id: string | null) => void;
  alternarCancelados: () => void;
  abrir: (d: DialogoAgenda) => void;
  fechar: () => void;
};

/** Estado de tela da agenda (Zustand): visão, dia, filtro e diálogo aberto. */
export const useAgendaStore = create<EstadoAgenda>((set) => ({
  visao: "semana",
  data: "",
  profissionalId: null,
  mostrarCancelados: false,
  dialogo: null,
  mudarVisao: (visao) => set({ visao }),
  irPara: (data) => set({ data }),
  filtrarProfissional: (profissionalId) => set({ profissionalId }),
  alternarCancelados: () => set((s) => ({ mostrarCancelados: !s.mostrarCancelados })),
  abrir: (dialogo) => set({ dialogo }),
  fechar: () => set({ dialogo: null }),
}));
