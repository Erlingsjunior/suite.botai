import { describe, expect, it } from "vitest";
import { chavesDe, IDIOMAS, MENSAGENS, variaveisDe } from "../index";

function valor(obj: unknown, caminho: string): unknown {
  return caminho.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj);
}

describe("traduções", () => {
  const base = chavesDe(MENSAGENS["pt-BR"]).sort();

  it("tem textos", () => {
    expect(base.length).toBeGreaterThan(50);
  });

  it.each(IDIOMAS)("%s tem exatamente as mesmas chaves do pt-BR", (idioma) => {
    expect(chavesDe(MENSAGENS[idioma]).sort()).toEqual(base);
  });

  it.each(IDIOMAS)("%s não tem texto vazio", (idioma) => {
    for (const chave of base) expect(String(valor(MENSAGENS[idioma], chave)).trim(), chave).not.toBe("");
  });

  it.each(IDIOMAS)("%s usa as mesmas variáveis do pt-BR", (idioma) => {
    for (const chave of base) {
      expect(variaveisDe(String(valor(MENSAGENS[idioma], chave))), chave).toEqual(
        variaveisDe(String(valor(MENSAGENS["pt-BR"], chave))),
      );
    }
  });
});
