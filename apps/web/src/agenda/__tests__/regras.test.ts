import { describe, expect, it } from "vitest";
import {
  calcularHorariosLivres,
  expedienteEfetivo,
  janelasDoDia,
  podeRemarcar,
  proximosStatus,
  validarEncaixe,
  validarMudancaDeStatus,
  type FaixaExpediente,
} from "../server/regras";
import { sobrepoe } from "../utils/intervalos";
import { horaLocal, instanteLocal } from "@/shared/utils/datas";

const FUSO = "America/Sao_Paulo";
const DIA = "2026-12-08"; // terça-feira
const h = (hora: string, data = DIA) => instanteLocal(data, hora, FUSO);
const horas = (lista: { inicio: Date }[]) => lista.map((i) => horaLocal(i.inicio, FUSO));
const EXPEDIENTE: FaixaExpediente[] = [{ diaSemana: 2, inicio: "09:00", fim: "12:00" }];

describe("sobrepoe (intervalo meio-aberto, como o tstzrange)", () => {
  it("encostar não é conflito", () => {
    expect(sobrepoe({ inicio: h("09:00"), fim: h("09:30") }, { inicio: h("09:30"), fim: h("10:00") })).toBe(false);
  });
  it("um minuto de sobra é conflito", () => {
    expect(sobrepoe({ inicio: h("09:00"), fim: h("09:31") }, { inicio: h("09:30"), fim: h("10:00") })).toBe(true);
  });
  it("um dentro do outro é conflito", () => {
    expect(sobrepoe({ inicio: h("09:00"), fim: h("12:00") }, { inicio: h("10:00"), fim: h("10:15") })).toBe(true);
  });
});

describe("calcularHorariosLivres", () => {
  const base = { data: DIA, fuso: FUSO, expediente: EXPEDIENTE, bloqueios: [], ocupados: [] };

  it("oferece de 15 em 15 minutos dentro do expediente, cabendo a duração inteira", () => {
    const livres = calcularHorariosLivres({ ...base, duracaoMin: 60 });
    expect(horas(livres)).toEqual(["09:00", "09:15", "09:30", "09:45", "10:00", "10:15", "10:30", "10:45", "11:00"]);
    expect(horaLocal(livres.at(-1)!.fim, FUSO)).toBe("12:00");
  });

  it("respeita o passo pedido", () => {
    expect(horas(calcularHorariosLivres({ ...base, duracaoMin: 30, passoMin: 30 }))).toEqual([
      "09:00",
      "09:30",
      "10:00",
      "10:30",
      "11:00",
      "11:30",
    ]);
  });

  it("tira o que sobrepõe agendamentos", () => {
    const livres = calcularHorariosLivres({
      ...base,
      duracaoMin: 30,
      passoMin: 30,
      ocupados: [{ inicio: h("10:00"), fim: h("10:45") }],
    });
    expect(horas(livres)).toEqual(["09:00", "09:30", "11:00", "11:30"]);
  });

  it("tira o que cai em bloqueio (almoço, folga)", () => {
    const livres = calcularHorariosLivres({
      ...base,
      expediente: [{ diaSemana: 2, inicio: "09:00", fim: "18:00" }],
      duracaoMin: 60,
      passoMin: 60,
      bloqueios: [{ inicio: h("12:00"), fim: h("13:00") }],
    });
    expect(horas(livres)).not.toContain("12:00");
    expect(horas(livres)).toContain("11:00");
    expect(horas(livres)).toContain("13:00");
  });

  it("bloqueio do dia inteiro zera o dia", () => {
    const livres = calcularHorariosLivres({
      ...base,
      duracaoMin: 30,
      bloqueios: [{ inicio: h("00:00"), fim: h("00:00", "2026-12-09") }],
    });
    expect(livres).toEqual([]);
  });

  it("não oferece horário no passado", () => {
    const livres = calcularHorariosLivres({ ...base, duracaoMin: 30, passoMin: 30, agora: h("10:10") });
    expect(horas(livres)).toEqual(["10:30", "11:00", "11:30"]);
  });

  it("dia sem expediente (folga) não tem horário", () => {
    expect(calcularHorariosLivres({ ...base, data: "2026-12-06", duracaoMin: 30 })).toEqual([]);
  });

  it("serviço maior que o expediente não cabe", () => {
    expect(calcularHorariosLivres({ ...base, duracaoMin: 240 })).toEqual([]);
  });

  it("junta duas faixas no mesmo dia (manhã e tarde)", () => {
    const livres = calcularHorariosLivres({
      ...base,
      expediente: [
        { diaSemana: 2, inicio: "14:00", fim: "15:00" },
        { diaSemana: 2, inicio: "09:00", fim: "10:00" },
      ],
      duracaoMin: 60,
    });
    expect(horas(livres)).toEqual(["09:00", "14:00"]);
  });

  it("devolve instantes em UTC certos para o fuso do negócio", () => {
    const [primeiro] = calcularHorariosLivres({ ...base, duracaoMin: 30 });
    expect(primeiro?.inicio.toISOString()).toBe("2026-12-08T12:00:00.000Z"); // 09:00 em São Paulo (UTC-3)
  });

  it("acompanha o horário de verão de outro fuso", () => {
    // 08/03/2026: Nova York adianta o relógio às 2h. 09:00 local já é UTC-4.
    const livres = calcularHorariosLivres({
      data: "2026-03-08",
      fuso: "America/New_York",
      expediente: [{ diaSemana: 0, inicio: "09:00", fim: "10:00" }],
      duracaoMin: 60,
      bloqueios: [],
      ocupados: [],
    });
    expect(livres[0]?.inicio.toISOString()).toBe("2026-03-08T13:00:00.000Z");
  });
});

describe("expedienteEfetivo", () => {
  const negocio: FaixaExpediente[] = [{ diaSemana: 1, inicio: "08:00", fim: "18:00" }];
  it("usa o do profissional quando ele tem", () => {
    expect(expedienteEfetivo(EXPEDIENTE, negocio)).toBe(EXPEDIENTE);
  });
  it("cai no do negócio quando o profissional não tem nenhum", () => {
    expect(expedienteEfetivo([], negocio)).toBe(negocio);
  });
  it("janelas do dia filtram pelo dia da semana", () => {
    expect(janelasDoDia(DIA, FUSO, negocio)).toEqual([]);
    expect(janelasDoDia("2026-12-07", FUSO, negocio)).toHaveLength(1);
  });
});

describe("validarEncaixe", () => {
  const base = { data: DIA, fuso: FUSO, expediente: EXPEDIENTE, bloqueios: [], agora: h("08:00") };
  it("aceita horário dentro do expediente", () => {
    expect(validarEncaixe({ ...base, intervalo: { inicio: h("09:00"), fim: h("09:30") } })).toBeNull();
  });
  it("recusa o que passa do fim do expediente", () => {
    expect(validarEncaixe({ ...base, intervalo: { inicio: h("11:45"), fim: h("12:15") } })).toBe("fora_do_expediente");
  });
  it("recusa bloqueio", () => {
    expect(
      validarEncaixe({
        ...base,
        intervalo: { inicio: h("10:00"), fim: h("10:30") },
        bloqueios: [{ inicio: h("10:15"), fim: h("11:00") }],
      }),
    ).toBe("em_bloqueio");
  });
  it("recusa passado", () => {
    expect(validarEncaixe({ ...base, agora: h("10:00"), intervalo: { inicio: h("09:00"), fim: h("09:30") } })).toBe(
      "no_passado",
    );
  });
});

describe("status do agendamento", () => {
  const inicio = h("10:00");
  it("segue marcado → confirmado → chegou → atendido", () => {
    expect(validarMudancaDeStatus("marcado", "confirmado", inicio, h("09:00")).ok).toBe(true);
    expect(validarMudancaDeStatus("confirmado", "chegou", inicio, h("09:55")).ok).toBe(true);
    expect(validarMudancaDeStatus("chegou", "atendido", inicio, h("10:30")).ok).toBe(true);
  });
  it("pode chegar sem ter confirmado", () => {
    expect(validarMudancaDeStatus("marcado", "chegou", inicio, h("10:00")).ok).toBe(true);
  });
  it("não pula para atendido sem chegar", () => {
    expect(validarMudancaDeStatus("marcado", "atendido", inicio, h("11:00"))).toEqual({
      ok: false,
      motivo: "transicao_invalida",
    });
  });
  it("atendido, faltou e cancelado são finais", () => {
    for (const final of ["atendido", "faltou", "cancelado"] as const) expect(proximosStatus(final)).toEqual([]);
  });
  it("faltou só depois da hora marcada", () => {
    expect(validarMudancaDeStatus("marcado", "faltou", inicio, h("09:00"))).toEqual({
      ok: false,
      motivo: "ainda_nao_comecou",
    });
    expect(validarMudancaDeStatus("confirmado", "faltou", inicio, h("10:20")).ok).toBe(true);
  });
  it("cancela de marcado, confirmado ou chegou", () => {
    for (const de of ["marcado", "confirmado", "chegou"] as const)
      expect(validarMudancaDeStatus(de, "cancelado", inicio, h("09:00")).ok).toBe(true);
  });
  it("só remarca marcado ou confirmado", () => {
    expect(podeRemarcar("marcado")).toBe(true);
    expect(podeRemarcar("confirmado")).toBe(true);
    expect(podeRemarcar("chegou")).toBe(false);
    expect(podeRemarcar("cancelado")).toBe(false);
  });
});
