// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { IDIOMAS, MENSAGENS, type Idioma } from "@suite/i18n";
import type { Agendamento } from "@suite/cliente/tipos";
import { CardAgendamento } from "../components/CardAgendamento";

const base: Agendamento = {
  id: "00000000-0000-4000-8000-000000000001",
  cliente: { id: "00000000-0000-4000-8000-000000000002", nome: "Ana Souza", telefone: "+5511987654321" },
  profissionalId: "00000000-0000-4000-8000-000000000003",
  profissionalNome: "Bia",
  profissionalCor: "#7c3aed",
  itemId: "00000000-0000-4000-8000-000000000004",
  itemNome: "Corte",
  inicio: "2026-12-07T13:00:00.000Z", // 10:00 em São Paulo
  fim: "2026-12-07T13:30:00.000Z",
  status: "confirmado",
  origem: "bot",
  precoCentavos: 4500,
};

function renderizar(idioma: Idioma, a: Agendamento = base, aoAbrir?: () => void) {
  return render(
    <NextIntlClientProvider locale={idioma} messages={MENSAGENS[idioma]} timeZone="America/Sao_Paulo">
      <CardAgendamento agendamento={a} fuso="America/Sao_Paulo" aoAbrir={aoAbrir} />
    </NextIntlClientProvider>,
  );
}

describe("CardAgendamento", () => {
  it.each(IDIOMAS)("mostra cliente, serviço, profissional, horário, telefone e status (%s)", (idioma) => {
    renderizar(idioma);
    expect(screen.getByText("Ana Souza")).toBeInTheDocument();
    expect(screen.getByText("Corte · Bia")).toBeInTheDocument();
    expect(screen.getByText(/10:00/)).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "tel:+5511987654321");
    expect(screen.getByText(MENSAGENS[idioma].status.confirmado)).toBeInTheDocument();
    expect(screen.getByLabelText(MENSAGENS[idioma].agenda.origemBot)).toHaveTextContent("🤖");
  });

  it("sem 🤖 quando foi marcado pelo painel", () => {
    renderizar("pt-BR", { ...base, origem: "painel" });
    expect(screen.queryByText("🤖")).not.toBeInTheDocument();
  });

  it("abre com clique e com Enter", async () => {
    const aoAbrir = vi.fn();
    renderizar("pt-BR", base, aoAbrir);
    const card = screen.getByRole("button");
    await userEvent.click(card);
    card.focus();
    await userEvent.keyboard("{Enter}");
    expect(aoAbrir).toHaveBeenCalledTimes(2);
  });
});
