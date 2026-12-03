import { describe, expect, it } from "vitest";
import { navegar, periodoDaVisao } from "../utils/periodo";
import { distribuirEmColunas, encaixarNaGrade } from "../utils/colunas";
import { useAgendaStore } from "../store/agenda.store";

const FUSO = "America/Sao_Paulo";

describe("periodoDaVisao", () => {
  it("dia", () => {
    const p = periodoDaVisao("dia", "2026-12-03", FUSO);
    expect(p.dias).toEqual(["2026-12-03"]);
    expect(p.de.toISOString()).toBe("2026-12-03T03:00:00.000Z");
    expect(p.ate.toISOString()).toBe("2026-12-04T03:00:00.000Z");
  });
  it("semana de segunda a domingo", () => {
    const p = periodoDaVisao("semana", "2026-12-03", FUSO);
    expect(p.dias[0]).toBe("2026-11-30");
    expect(p.dias.at(-1)).toBe("2026-12-06");
    expect(p.dias).toHaveLength(7);
  });
  it("mês em semanas inteiras", () => {
    const p = periodoDaVisao("mes", "2026-12-15", FUSO);
    expect(p.dias[0]).toBe("2026-11-30");
    expect(p.dias.at(-1)).toBe("2027-01-03");
    expect(p.dias.length % 7).toBe(0);
  });
});

describe("navegar", () => {
  it("anda dia, semana e mês", () => {
    expect(navegar("dia", "2026-12-31", 1)).toBe("2027-01-01");
    expect(navegar("semana", "2026-12-03", -1)).toBe("2026-11-26");
    expect(navegar("mes", "2026-12-15", 1)).toBe("2027-01-15");
  });
  it("no mês, não estoura o último dia", () => {
    expect(navegar("mes", "2026-01-31", 1)).toBe("2026-02-28");
    expect(navegar("mes", "2026-03-31", -1)).toBe("2026-02-28");
  });
});

describe("distribuirEmColunas", () => {
  it("quem não se sobrepõe ocupa a largura toda", () => {
    const r = distribuirEmColunas([
      { id: "a", inicioMin: 540, fimMin: 570 },
      { id: "b", inicioMin: 570, fimMin: 600 },
    ]);
    expect(r.map((x) => [x.id, x.coluna, x.totalColunas])).toEqual([
      ["a", 0, 1],
      ["b", 0, 1],
    ]);
  });
  it("sobrepostos dividem a largura e reaproveitam coluna livre", () => {
    const r = distribuirEmColunas([
      { id: "a", inicioMin: 540, fimMin: 600 },
      { id: "b", inicioMin: 550, fimMin: 570 },
      { id: "c", inicioMin: 575, fimMin: 590 },
    ]);
    const por = Object.fromEntries(r.map((x) => [x.id, x]));
    expect(por.a).toMatchObject({ coluna: 0, totalColunas: 2 });
    expect(por.b).toMatchObject({ coluna: 1, totalColunas: 2 });
    expect(por.c).toMatchObject({ coluna: 1, totalColunas: 2 });
  });
  it("encaixa na grade de 15 minutos", () => {
    expect(encaixarNaGrade(547)).toBe(540);
    expect(encaixarNaGrade(553)).toBe(555);
  });
});

describe("agenda.store", () => {
  it("guarda visão, filtro e diálogo", () => {
    const s = useAgendaStore.getState();
    s.mudarVisao("mes");
    s.filtrarProfissional("p1");
    s.abrir({ tipo: "detalhes", agendamentoId: "x" });
    s.alternarCancelados();
    expect(useAgendaStore.getState()).toMatchObject({
      visao: "mes",
      profissionalId: "p1",
      mostrarCancelados: true,
      dialogo: { tipo: "detalhes", agendamentoId: "x" },
    });
    useAgendaStore.getState().fechar();
    expect(useAgendaStore.getState().dialogo).toBeNull();
  });
});
