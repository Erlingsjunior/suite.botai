import { describe, expect, it } from "vitest";
import {
  dataLocal,
  diaDaSemana,
  ehData,
  horaLocal,
  horaParaMinutos,
  inicioDaSemana,
  instanteLocal,
  limitesDoDia,
  somarDias,
  fusoValido,
  diasNoMes,
} from "../utils/datas";
import { formatarTelefone, normalizarTelefone } from "../utils/telefone";
import { formatarCentavos, textoParaCentavos } from "../utils/moeda";
import { ErroDominio } from "../lib/erros";

describe("datas e fuso", () => {
  it("converte hora local do negócio para o instante certo", () => {
    expect(instanteLocal("2026-12-03", "09:00", "America/Sao_Paulo").toISOString()).toBe("2026-12-03T12:00:00.000Z");
    expect(instanteLocal("2026-12-03", "09:00", "Europe/Madrid").toISOString()).toBe("2026-12-03T08:00:00.000Z");
    expect(instanteLocal("2026-12-03", "24:00", "America/Sao_Paulo").toISOString()).toBe("2026-12-04T03:00:00.000Z");
  });
  it("volta do instante para dia e hora locais", () => {
    const i = new Date("2026-12-04T01:30:00.000Z");
    expect(dataLocal(i, "America/Sao_Paulo")).toBe("2026-12-03");
    expect(horaLocal(i, "America/Sao_Paulo")).toBe("22:30");
    expect(dataLocal(i, "UTC")).toBe("2026-12-04");
  });
  it("calcula os limites do dia no fuso", () => {
    const { inicio, fim } = limitesDoDia("2026-12-03", "America/Sao_Paulo");
    expect(inicio.toISOString()).toBe("2026-12-03T03:00:00.000Z");
    expect(fim.toISOString()).toBe("2026-12-04T03:00:00.000Z");
  });
  it("lida com calendário", () => {
    expect(diaDaSemana("2026-12-03")).toBe(4);
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(somarDias("2026-03-01", -1)).toBe("2026-02-28");
    expect(inicioDaSemana("2026-12-03")).toBe("2026-11-30");
    expect(inicioDaSemana("2026-12-06")).toBe("2026-11-30");
    expect(inicioDaSemana("2026-11-30")).toBe("2026-11-30");
    expect(diasNoMes("2028-02-10")).toBe(29);
  });
  it("valida datas, horas e fusos", () => {
    expect(ehData("2026-02-30")).toBe(false);
    expect(ehData("2026-12-03")).toBe(true);
    expect(horaParaMinutos("09:30")).toBe(570);
    expect(horaParaMinutos("09:30:00")).toBe(570);
    expect(() => horaParaMinutos("25:00")).toThrow();
    expect(fusoValido("America/Sao_Paulo")).toBe(true);
    expect(fusoValido("Lua/Base")).toBe(false);
  });
});

describe("telefone", () => {
  it.each(["(11) 99999-0000", "11999990000", "+55 11 99999-0000", "011 99999-0000", "0055 11 99999 0000"])(
    "%s vira +5511999990000",
    (t) => expect(normalizarTelefone(t)).toBe("+5511999990000"),
  );
  it("aceita fixo e outros países", () => {
    expect(normalizarTelefone("(11) 3333-4444")).toBe("+551133334444");
    expect(normalizarTelefone("+34 612 345 678")).toBe("+34612345678");
  });
  it("recusa o que não é telefone", () => {
    expect(normalizarTelefone("")).toBeNull();
    expect(normalizarTelefone("123")).toBeNull();
    expect(normalizarTelefone(undefined)).toBeNull();
  });
  it("formata para a tela", () => {
    expect(formatarTelefone("+5511999990000")).toBe("(11) 99999-0000");
    expect(formatarTelefone("+551133334444")).toBe("(11) 3333-4444");
    expect(formatarTelefone("+34612345678")).toBe("+34612345678");
  });
});

describe("moeda em centavos", () => {
  it("formata", () => {
    expect(formatarCentavos(4500).replace(/\s/g, " ")).toBe("R$ 45,00");
  });
  it.each([
    ["45", 4500],
    ["45,9", 4590],
    ["45,90", 4590],
    ["45.90", 4590],
    ["1.234,56", 123456],
    ["R$ 80", 8000],
  ])("%s → %i", (t, c) => expect(textoParaCentavos(t)).toBe(c));
  it("recusa vazio", () => expect(textoParaCentavos("")).toBeNull());
});

describe("ErroDominio", () => {
  it("vira a resposta do contrato com o status HTTP certo", () => {
    const e = new ErroDominio("horario_ocupado", "Horário ocupado", {
      sugestoes: [{ inicio: "a", fim: "b", profissionalId: "c" }],
    });
    expect(e.status).toBe(409);
    expect(e.paraResposta()).toEqual({
      codigo: "horario_ocupado",
      mensagem: "Horário ocupado",
      sugestoes: [{ inicio: "a", fim: "b", profissionalId: "c" }],
    });
  });
});
