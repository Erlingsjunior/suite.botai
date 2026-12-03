<div align="center">

# 🗂️ Suíte BotAí

### O painel de gestão que nasce junto com cada chatbot do BotAí

**Agenda · Tarefas · Catálogo · Caixa · Clientes · Equipe**
na web e no celular, com o bot lendo tudo **ao vivo**

![status](https://img.shields.io/badge/status-agenda%20rodando-2ea44f)
![fase](https://img.shields.io/badge/fase-1%20·%20agenda-blue)
![idiomas](https://img.shields.io/badge/idiomas-pt%20·%20es%20·%20en-orange)
![web](https://img.shields.io/badge/web-Next.js-black)
![mobile](https://img.shields.io/badge/mobile-Expo%20(Android)-3ddc84)
![dados](https://img.shields.io/badge/dados-Postgres%20%2B%20Firebase-336791)

*Um produto [T.I.Sunami](https://tisunami.com) 🌊*

</div>

---

## 💡 A ideia em 30 segundos

Hoje um chatbot responde com o que alguém escreveu nele um dia. Se o preço mudou, o horário encheu ou o produto acabou, **o bot não sabe** e erra com o cliente.

Na Suíte BotAí é o contrário: quem cria um chatbot no [BotAí](https://github.com/Erlingsjunior/Bot.AI) sai com o bot pronto **e** com um painel para tocar o negócio. O bot **consulta a suíte antes de oferecer qualquer coisa**:

| O dono faz no painel… | …e o bot já sabe |
|---|---|
| Muda o preço do corte | Passa o preço novo na próxima conversa |
| Bloqueia a tarde de sexta | Para de oferecer esse horário |
| O estoque da pomada zera | Não oferece a pomada; avisa o dono para repor |
| Cadastra um barbeiro novo | Já marca horário com ele |

E o caminho de volta também existe: **o bot marca na agenda, cadastra o cliente novo e avisa o dono no celular.**

---

## 🧩 Os módulos

```mermaid
flowchart LR
    C((💬 Cliente)) -->|conversa| B[🤖 Bot BotAí]
    B -->|lê horários livres| A[📅 Agenda]
    B -->|lê preços e estoque| K[🏷️ Catálogo]
    B -->|cadastra quem é novo| CL[👥 Clientes]
    A -->|atendimentos do dia| T[✅ Tarefas]
    A -->|atendeu → lança| CX[💰 Caixa]
    K -->|vendeu → baixa estoque| CX
    K -->|abaixo do mínimo| T
    CL -->|cliente novo| N[🔔 Aviso no celular do dono]
    E[🧑‍🔧 Equipe] --> A
```

| | Módulo | O que faz |
|---|---|---|
| 📅 | **Agenda** | Calendário de verdade (dia, semana, mês), um card por cliente marcado, por profissional, **sem horário em conflito** (o banco garante) |
| ✅ | **Tarefas** | O to-do do dia se monta sozinho com os atendimentos + tarefas manuais do dono |
| 🏷️ | **Catálogo** | Serviços (preço, duração, quem faz) e produtos (preço, estoque, estoque mínimo) |
| 💰 | **Caixa** | O caixa do dia: atendimentos e vendas entram sozinhos; estorno em vez de apagar; alerta de reposição |
| 👥 | **Clientes** | Cadastro, importação por planilha, deduplicação inteligente de telefone e e-mail, LGPD |
| 🧠 | **Memória de cliente** | O bot lembra do gosto, das compras e do aniversário de cada cliente e puxa a recompra ("aquela pomada ainda tem?") |
| 🧑‍🔧 | **Equipe** | Profissionais, expedientes, folgas e permissões |

---

## 🏗️ Como as peças se encaixam

```mermaid
flowchart TB
    subgraph contrato[📜 Contrato único da API · OpenAPI]
        K[Kubb gera tipos, Zod e hooks TanStack]
    end
    subgraph suite[Este repositório]
        W[🖥️ Web · Next.js + shadcn/ui]
        M[📱 App · Expo / React Native]
        S[⚙️ Backend · rotas Node do Next]
    end
    BOT[🤖 Motor do BotAí<br/>outro repositório]
    PG[(🐘 Postgres · Neon<br/>dados do negócio)]
    FB[🔥 Firebase<br/>login · avisos · arquivos · erros]

    K -.-> W
    K -.-> M
    K -.-> BOT
    W --> S
    M --> S
    BOT <-->|API do bot + avisos assinados| S
    S --> PG
    S --> FB
```

**Três regras que sustentam tudo:**

1. **A suíte é dona dos dados do negócio.** O bot nunca grava direto no banco: ele pergunta e pede pela API.
2. **O bot é dono da conversa.** O motor do BotAí continua genérico; para ele, a suíte é só mais uma fonte de dados.
3. **Um contrato só.** Web, celular e bot usam o mesmo contrato. Mudou o contrato, o TypeScript acusa nos três antes de ir para o ar.

---

## 💵 Planos

| | **Bot** | **Bot + Agenda** | **Bot + Suíte** | **Bot + Suíte IA** |
|---|:---:|:---:|:---:|:---:|
| **Mensalidade** | **R$ 149** | **R$ 249** | **R$ 397** | **R$ 597** |
| 🤖 Chatbot (WhatsApp, site, iframe) | ✅ | ✅ | ✅ | ✅ |
| 📅 Agenda e ✅ Tarefas | — | ✅ | ✅ | ✅ |
| 🏷️ Catálogo · 💰 Caixa · 👥 Clientes | — | — | ✅ | ✅ |
| 📱 App no celular · 🎨 tema e logo | — | ✅ | ✅ | ✅ |
| 🧠 IA no núcleo + ganchos de recompra | — | — | — | ✅ |

7 dias grátis em todos. Franquias, extras e a conta de custo × valor para o cliente: [seção 11 do desenho](docs/DESENHO-DA-SUITE.md#11-planos).

---

## 🛠️ Stack

| Camada | Escolha |
|---|---|
| Web + backend | **Next.js** (App Router) com rotas de API em **Node** |
| Interface | **shadcn/ui** + Tailwind, tema gerado a partir da cor e do logo de cada cliente |
| Dados no cliente | **TanStack Query** (servidor) · **Zustand** (estado da tela) · **TanStack Table** |
| Validação | **Zod** em todas as fronteiras |
| Contrato | **OpenAPI** → **Kubb** gera tipos, schemas Zod e hooks |
| Banco | **Postgres** (Neon) com **Drizzle**, `negocio_id` em tudo e RLS |
| Login, avisos, arquivos, erros | **Firebase** (Auth, FCM, Storage, Crashlytics) |
| Celular | **Expo** (React Native): Android agora, iOS depois |
| IA | **Claude**, nativa e desligável por negócio |
| Idiomas | português, espanhol e inglês |
| Monorepo | **pnpm** + **Turborepo** |
| Testes | Vitest, Testing Library, Playwright, testes de contrato |

---

## 📂 Mapa do repositório

A estrutura segue a **Screaming Architecture**: abrir o projeto e ela **grita o que ele faz**.

```
suite.botai/
├── apps/
│   ├── web/              🖥️ Next.js: telas + backend
│   │   └── src/
│   │       ├── agenda/       📅 components · hooks · store · schemas · server · utils · __tests__
│   │       ├── tarefas/      ✅
│   │       ├── catalogo/     🏷️
│   │       ├── caixa/        💰
│   │       ├── clientes/     👥
│   │       ├── equipe/       🧑‍🔧
│   │       ├── notificacoes/ 🔔
│   │       ├── ia/           🧠
│   │       ├── tenant/       🎨 negócio, plano, tema, idioma
│   │       └── auth/         🔐
│   └── mobile/           📱 Expo, com as mesmas pastas de domínio
├── packages/
│   ├── contrato/         📜 openapi.yaml, a fonte única da API
│   ├── cliente/          ⚙️ gerado pelo Kubb (não editar à mão)
│   ├── i18n/             🌎 pt · es · en
│   ├── tema/             🎨 tokens e paleta por cliente
│   └── config/           🔧 tsconfig, eslint, prettier
└── docs/
    └── DESENHO-DA-SUITE.md   📖 o desenho completo
```

> 🚧 Hoje existem `apps/web` com **Agenda, Equipe e Catálogo (serviços)** e os pacotes `contrato`, `cliente`, `i18n`, `tema` e `config`. Os outros domínios e o app de celular chegam nas próximas fases.

---

## ▶️ Como rodar

Precisa de **Node 22** e **pnpm** (`corepack enable` instala a versão certa). Não precisa de conta em nada: o banco é um Postgres local em WebAssembly (PGlite) e o login usa um usuário de teste.

```bash
pnpm install
pnpm dev        # gera o cliente da API e sobe http://localhost:3100
```

1. Abra <http://localhost:3100> e clique em **Entrar com o usuário de teste**.
2. Em **Equipe**, cadastre um profissional e clique em **Expediente** para dizer os dias e horários.
3. Em **Agenda**, clique em **Novo agendamento** (ou num horário vazio da grade), escolha serviço e horário e marque.
4. Abra o card e use **Remarcar**, ou arraste o card na grade. Tente um horário já ocupado: a suíte bloqueia e sugere os livres mais perto.

| Comando | O que faz |
|---|---|
| `pnpm test` | Todos os testes (regras da agenda, banco com RLS e `sem_conflito`, API contra o contrato, telas, traduções, tema) |
| `pnpm typecheck` | TypeScript em todos os pacotes |
| `pnpm lint` | ESLint, incluindo a regra de um domínio não entrar nas pastas de outro |
| `pnpm gerar` | Regenera `packages/cliente` a partir de `packages/contrato/openapi.yaml` |

**Dados locais:** ficam em `apps/web/.dados/` (fora do Git). Apague a pasta para começar do zero; o negócio de teste e três serviços voltam sozinhos.

**Configuração:** copie `apps/web/.env.example` para `apps/web/.env`. Vazio funciona. Para usar um Postgres de verdade, preencha `DATABASE_URL`; para o login real, as variáveis `FIREBASE_*` (o modo de teste só liga fora de produção).

**Decisões desta primeira entrega:**

- **Kubb 4** (e não 5) porque o Kubb 5 pede Node 22.22+; o código gerado é o mesmo formato.
- **Avisos ao dono** saem por `notificacoes/` (`avisarDono`). O canal do app Tagged está só desenhado: ainda não envia nada.
- O bot ainda não chama a suíte. A regra que ele vai usar (`criarAgendamento(..., "bot")`, horários livres, 🤖 no card) já existe e está testada.

---

## 📏 Combinados do código

1. **Tudo em português**: pastas, funções e hooks (`calcularHorariosLivres`, `useAgendaDaSemana`, `lancarNoCaixa`). Em inglês só o que o framework exige (`page.tsx`, `route.ts`, `use…`).
2. **Cada domínio é dono das suas pastas.** Um domínio só usa o outro pelo `index.ts` dele (regra de ESLint).
3. **Rotas finas:** validam com Zod, chamam o domínio e respondem. A regra de negócio fica no domínio, onde é testada.
4. **Dinheiro em centavos**, nunca em número quebrado. **Estorno, nunca apagar.**
5. **A IA sugere, o dono decide.** Nada com efeito externo acontece sem um clique do dono.
6. **Tudo testado.** Regra de negócio sem teste não entra.
7. **Segredos só no `.env`**, nunca no Git.

---

## 🗺️ Roteiro

```mermaid
flowchart LR
    F0[0 · Fundação] --> F1[1 · Equipe, Catálogo e Agenda]
    F1 --> F2[2 · Bot lendo a suíte 🚩 piloto]
    F2 --> F3[3 · Clientes]
    F3 --> F4[4 · Tarefas e Caixa]
    F4 --> F5[5 · App Android]
    F5 --> F6[6 · IA nativa]
    F6 --> F7[7 · Lançamento 🚀]
```

| Fase | Marco |
|---|---|
| **0 · Fundação** | Entrar e ver o painel vazio com a cara do negócio |
| **1 · Equipe, Catálogo e Agenda** | Marcar e remarcar pelo painel, sem conflito |
| **2 · Bot lendo a suíte** | **Piloto:** um negócio real com o bot marcando na agenda da suíte |
| **3 · Clientes** | O bot cadastra o cliente novo e avisa o dono sozinho |
| **4 · Tarefas e Caixa** | Fechar o primeiro dia de caixa |
| **5 · App Android** | O app instalado no celular do dono piloto |
| **6 · IA nativa** | Resumo do dia, clientes sumidos, reposição; liga e desliga por negócio |
| **7 · Lançamento** | Primeiro cliente pagante, entrando pelo botão **BotAí** em tisunami.com |

---

## 📖 Quer entender a fundo?

O [**documento de desenho**](docs/DESENHO-DA-SUITE.md) explica tudo em 15 seções. Atalhos:

| Tema | O que tem lá |
|---|---|
| 🧱 [Modelo de dados](docs/DESENHO-DA-SUITE.md#3-modelo-de-dados-postgres) | tabelas e o que o banco garante sozinho |
| 🔥 [Firebase](docs/DESENHO-DA-SUITE.md#4-firebase-o-que-ele-faz-e-o-que-não-faz) | o que ele faz e o que não faz |
| 🔌 [API entre a suíte e o bot](docs/DESENHO-DA-SUITE.md#5-contrato-da-api-entre-a-suíte-e-o-bot) | o que o bot lê, o que pede, os avisos assinados |
| 🧠 [IA nativa](docs/DESENHO-DA-SUITE.md#8-ia-nativa) | o que a IA faz em cada módulo |
| 🌎 [Idiomas e tema](docs/DESENHO-DA-SUITE.md#9-idiomas-e-personalização-por-cliente) | pt/es/en e a suíte com a cara do cliente |
| 🔐 [Login e papéis](docs/DESENHO-DA-SUITE.md#10-entrada-e-login) | dono, gerente, funcionário |
| 🖼️ [Esboço das telas](docs/DESENHO-DA-SUITE.md#13-esboço-das-telas) | agenda, tarefas, caixa e o app |

---

## 🔗 Família BotAí

| Repositório | Papel |
|---|---|
| [**Bot.AI**](https://github.com/Erlingsjunior/Bot.AI) | O motor dos chatbots: a Marina (atendente do site), o Dave (que cria chatbots conversando) e os bots dos clientes |
| **suite.botai** (este) | O painel de gestão que o bot lê ao vivo |
| [tisunami.com](https://tisunami.com) | O site, onde o cliente conhece, testa e entra |

<div align="center">

---

**Suíte BotAí** · o painel que nasce junto com o seu chatbot 🌊
Feito com ❤️ pela **T.I.Sunami**

</div>
