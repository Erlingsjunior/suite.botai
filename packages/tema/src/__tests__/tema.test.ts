import { describe, expect, it } from "vitest";
import { contraste, gerarPaleta, hexParaRgb, passaAA, rgbParaHex, textoSobre, variaveisCss } from "../index";

describe("cor", () => {
  it("converte hex curto e longo", () => {
    expect(hexParaRgb("#fff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(hexParaRgb("0e7490")).toEqual({ r: 14, g: 116, b: 144 });
    expect(rgbParaHex({ r: 14, g: 116, b: 144 })).toBe("#0e7490");
  });

  it("recusa cor inválida", () => {
    expect(() => hexParaRgb("azul")).toThrow();
  });

  it("calcula contraste conforme a WCAG", () => {
    expect(contraste("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contraste("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(passaAA("#767676", "#ffffff")).toBe(true);
    expect(passaAA("#777777", "#ffffff")).toBe(false);
  });

  it("escolhe texto branco no escuro e preto no claro", () => {
    expect(textoSobre("#0e7490")).toBe("#ffffff");
    expect(textoSobre("#fde047")).toBe("#0a0a0a");
  });
});

describe("gerarPaleta", () => {
  it.each(["#0e7490", "#fde047", "#ff00ff", "#ffffff", "#000000", "#22c55e"])(
    "gera paleta AA para %s nos modos claro e escuro",
    (cor) => {
      const r = gerarPaleta({ primaria: cor });
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      for (const p of [r.claro, r.escuro]) {
        expect(contraste(p.primariaTexto, p.primaria)).toBeGreaterThanOrEqual(4.5);
        expect(contraste(p.primariaSuaveTexto, p.primariaSuave)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it("recusa cor inválida", () => {
    expect(gerarPaleta({ primaria: "nada" })).toEqual({ ok: false, motivo: "cor_invalida" });
  });

  it("mantém a cor original quando ela já passa", () => {
    const r = gerarPaleta({ primaria: "#0E7490" });
    expect(r.ok && r.claro.primaria).toBe("#0e7490");
  });

  it("gera as variáveis do shadcn", () => {
    const r = gerarPaleta({ primaria: "#0e7490" });
    if (!r.ok) throw new Error("deveria gerar");
    expect(Object.keys(variaveisCss(r.claro))).toEqual([
      "--primary",
      "--primary-foreground",
      "--accent",
      "--accent-foreground",
      "--ring",
    ]);
  });
});
