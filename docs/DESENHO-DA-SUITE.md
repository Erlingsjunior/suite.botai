<div align="center">

# 🗂️ Suíte T.I.Sunami

### O painel de gestão que nasce junto com cada chatbot do BotAí

*Documento de desenho · versão 2 · 02/12/2026 · decisões do Erling incluídas*

</div>

---

> **Em uma frase:** quem cria um chatbot no BotAí sai com o bot pronto **e** com uma suíte para gerenciar o negócio: agenda, tarefas, catálogo, caixa e clientes. O bot lê a suíte antes de oferecer qualquer coisa, então **tudo que o dono muda, o bot sabe na hora**.

---

## 📑 Sumário

1. [O tríplice](#1-o-tríplice)
2. [Os módulos e como um alimenta o outro](#2-os-módulos-e-como-um-alimenta-o-outro)
3. [Modelo de dados (Postgres)](#3-modelo-de-dados-postgres)
4. [Firebase: o que ele faz e o que não faz](#4-firebase-o-que-ele-faz-e-o-que-não-faz)
5. [Contrato da API entre a suíte e o bot](#5-contrato-da-api-entre-a-suíte-e-o-bot)
6. [Mapa de pastas (Screaming Architecture)](#6-mapa-de-pastas-screaming-architecture)
7. [Stack e por quê](#7-stack-e-por-quê)
8. [IA nativa](#8-ia-nativa)
9. [Idiomas e personalização por cliente](#9-idiomas-e-personalização-por-cliente)
10. [Entrada e login](#10-entrada-e-login)
11. [Planos](#11-planos)
12. [Testes](#12-testes)
13. [Esboço das telas](#13-esboço-das-telas)
14. [Roteiro de entrega](#14-roteiro-de-entrega)
15. [Decisões que precisam do seu OK](#15-decisões-que-precisam-do-seu-ok)

---

## 1. O tríplice

```
                    ┌──────────────────────────────┐
                    │  Contrato da API (OpenAPI)   │
                    │  uma fonte só → Kubb gera    │
                    │  tipos, Zod e hooks          │
                    └───────┬──────────┬───────────┘
                            │          │
      ┌─────────────────────▼──┐   ┌───▼─────────────────────┐   ┌──────────────────────────┐
      │ 🖥️ Suíte web            │   │ 📱 App Android            │   │ 🤖 Chatbot BotAí          │
      │ Next.js + shadcn/ui     │   │ Expo (React Native)      │   │ motor Node (outro repo)  │
      │ painel completo         │   │ avisos, agenda, bot      │   │ WhatsApp, site, iframe   │
      └────────────┬────────────┘   └────────────┬─────────────┘   └─────────────┬────────────┘
                   │                             │                               │
                   └──────────────┬──────────────┘                               │
                                  ▼                                              ▼
                     ┌─────────────────────────┐              ┌─────────────────────────────┐
                     │ Backend da suíte (Next) │ ◀── API ───▶ │ Fonte de dados "Suíte" no   │
                     │ dono dos dados          │   do bot     │ motor (lê e pede ações)     │
                     └────────────┬────────────┘              └─────────────────────────────┘
                                  │
                ┌─────────────────┴──────────────────┐
                ▼                                    ▼
       ┌─────────────────┐                ┌──────────────────────┐
       │ Postgres (Neon) │                │ Firebase             │
       │ dados do negócio│                │ login · avisos ·     │
       └─────────────────┘                │ arquivos · erros     │
                                          └──────────────────────┘
```

**Três regras que sustentam tudo:**
1. **A suíte é dona dos dados do negócio.** O bot nunca grava direto no banco: ele **pergunta** e **pede** pela API.
2. **O bot é dono da conversa.** O motor do BotAí continua genérico, porque também atende a Marina, o Dave e o futuro agente Microsoft 365. Para ele, a suíte é só mais uma "fonte de dados".
3. **Um contrato só.** A web, o celular e o bot usam o mesmo contrato da API. Se o contrato mudar, o TypeScript acusa o erro nos três antes de ir para o ar.

---

## 2. Os módulos e como um alimenta o outro

```
 Cliente fala com o bot ──▶ 👥 Clientes ── novo? cadastra e avisa o dono (📱)
          │
          ▼
 📅 Agenda ─ card do cliente ──▶ ✅ Tarefas do dia (vira tarefa com horário)
          │                              │
          │                     dono marca "atendido"
          │                              ▼
 🏷️ Catálogo ◀─ venda baixa o estoque ─ 💰 Caixa (entra o valor recebido)
          │
          └──▶ estoque no mínimo? aviso de reposição (📱)
```

### 📅 Agenda
- Calendário de **dia, semana e mês**, com **um card por cliente agendado**: nome, serviço, profissional, horário e telefone com um toque.
- **Status do card:** `marcado → confirmado → chegou → atendido` ou `faltou` / `cancelado`.
- Arrastar o card remarca. Se o cliente marcou pelo bot, o bot avisa o cliente da mudança.
- **Equipe dentro da agenda:** cada profissional tem os seus horários, as suas folgas e os serviços que faz. O bot oferece **o horário certo com a pessoa certa**.
- **Bloqueios:** almoço, folga, feriado. O bot respeita na hora.
- **Sem conflito, garantido pelo banco** (ver seção 3), não só pelo código.

### ✅ Tarefas (to-do)
- **Os agendamentos do dia aparecem como tarefas**, na ordem dos horários.
- O dono acrescenta **tarefas manuais** ("ligar para o fornecedor", "repor toalhas"), com ou sem hora, e pode passar uma tarefa para um funcionário.
- **Marcar um agendamento como "atendido" lança o valor no caixa**, perguntando só a forma de pagamento. Ninguém digita a mesma coisa duas vezes.

### 🏷️ Catálogo
- Dois tipos de item:
  - **Serviço**: preço, descrição e **duração**, e quais profissionais fazem.
  - **Produto**: preço, descrição, **estoque** e **estoque mínimo**.
- Adicionar, alterar, desativar e excluir. Foto opcional.
- **O bot lê o catálogo a cada conversa.** Não existe cópia para ficar desatualizada.
- **Estoque zerado: o bot para de oferecer** aquele produto sozinho.
- Importação por planilha (o leitor de planilha do BotAí já existe e vem junto).

### 💰 Caixa
- **Só entra no caixa o que foi recebido de fato**: atendimento marcado como atendido e pago, ou venda de produto. Agendado não é dinheiro.
- Forma de pagamento em cada lançamento: PIX, dinheiro, débito, crédito ou outro.
- **Fechamento do dia**, com o total por forma de pagamento e por profissional.
- Lançamentos não são apagados. Correção é feita com um **estorno**, para o histórico continuar confiável.
- **Aviso de reposição** quando um produto chega ao estoque mínimo.
- ⚠️ **É controle de gestão, não emissor de nota fiscal.** Nota fiscal pode virar uma integração no futuro.

### 👥 Clientes
- O dono **importa a lista que já tem** por planilha.
- **O bot cadastra sozinho** quem chega pela conversa, quando o **telefone** ou o **e-mail** ainda não existe na lista, e **avisa o dono** (no painel e no celular).
- A comparação é "inteligente": `(11) 99999-0000`, `11999990000` e `+55 11 99999-0000` são o mesmo número, e e-mails são comparados sem diferença de maiúsculas.
- Ficha do cliente com histórico de agendamentos, compras, faltas e observações.
- **LGPD:** botão para apagar o cliente a pedido dele e registro do consentimento.

#### 🧠 Memória de cliente (o bot lembra de cada um)
O bot guarda **pequenos dados de cada cliente**, como um bom vendedor de balcão faria:

| O que guarda | De onde vem | Para que serve |
|---|---|---|
| Nome e como gosta de ser chamado | conversa | "Fala, Zé!" em vez de "Olá, cliente" |
| Aniversário | conversa ou cadastro | parabéns no dia (com cupom, se o dono quiser) |
| Produtos e serviços de que gosta | compras + conversa ("adorei aquela pomada") | sugestão certeira |
| Últimas compras com data | 💰 Caixa / 🏷️ Catálogo | gancho de recompra |
| Coisas importantes ditas | conversa ("tenho alergia a X", "só posso sábado") | atendimento que presta atenção |

- **Ganchos de venda:** "curtiu aquela pomada que você levou semana passada?" e, **depois de ~30 dias** (ou do ciclo do produto), "aquela pomada ainda tem? Se estiver acabando, já separo outra pra você".
- O ciclo de recompra pode ser ajustado **por produto** (pomada 30 dias, shampoo 45, ração 25…).
- **A IA anota, o dono vê:** cada lembrança aparece na ficha do cliente e pode ser editada ou apagada (LGPD: o cliente pode pedir para esquecer).
- **Custo no WhatsApp:** mensagem ativa de venda é categoria *marketing* na Meta (≈ R$ 0,32 cada). Por isso os ganchos proativos vêm em **franquia por plano** (seção 11); dentro de uma conversa que o cliente começou, lembrar é de graça.
- Tabela nova: `memorias_cliente` (`id`, `negocio_id`, `cliente_id`, `tipo` (`preferencia` · `data` · `fato`), `texto`, `origem`, `criado_em`) e campo `ciclo_recompra_dias` em `itens`.

---

## 3. Modelo de dados (Postgres)

### Princípios
- **Isolamento total por negócio.** Toda tabela de dados tem `negocio_id`. Há duas barreiras:
  1. a camada de acesso do código **exige** o `negocioId` em toda consulta;
  2. o Postgres tem **Row Level Security**, que filtra pelo negócio da sessão mesmo se o código errar.
- **Dinheiro em centavos** (inteiro). Nada de `float` para dinheiro.
- **Horários em `timestamptz`**, com o **fuso do negócio** guardado no cadastro dele.
- **Ninguém apaga dinheiro.** Caixa e estoque guardam **movimentos**; saldo e totais são calculados a partir deles.
- **Auditoria:** quem mudou o quê e quando, em preço, caixa, estoque e agenda.

### Tabelas

```
negocios ─┬─ membros ── usuarios (firebase_uid)
          ├─ profissionais ─┬─ expedientes
          │                 ├─ bloqueios
          │                 └─ profissional_servicos ── itens
          ├─ itens ── estoque_movimentos
          ├─ clientes
          ├─ agendamentos (cliente, profissional, item)
          ├─ tarefas (pode apontar para um agendamento)
          ├─ vendas ── venda_itens
          ├─ caixa_lancamentos (agendamento ou venda) ── caixa_fechamentos
          ├─ notificacoes · dispositivos (token do FCM)
          ├─ chaves_bot · uso_ia · auditoria
```

| Tabela | Campos principais |
|---|---|
| `negocios` | `id`, `nome`, `slug`, `plano`, `ia_ativa`, `fuso`, `idioma_padrao`, `tema` (cores), `logo_path`, `bot_id` |
| `usuarios` | `id`, `firebase_uid` (único), `email`, `nome`, `idioma` |
| `membros` | `negocio_id`, `usuario_id`, `papel` (`dono` · `gerente` · `funcionario`), `profissional_id` (se atende) |
| `profissionais` | `id`, `negocio_id`, `nome`, `cor`, `ativo` |
| `expedientes` | `profissional_id` (ou o negócio todo), `dia_semana`, `inicio`, `fim` |
| `bloqueios` | `profissional_id` (ou todos), `inicio`, `fim`, `motivo` |
| `itens` | `id`, `negocio_id`, `tipo` (`servico` · `produto`), `nome`, `descricao`, `preco_centavos`, `duracao_min`, `estoque`, `estoque_minimo`, `ativo`, `imagem_path` |
| `clientes` | `id`, `negocio_id`, `nome`, `telefone_e164`, `email_normalizado`, `origem` (`manual` · `planilha` · `bot`), `consentimento_em`, `observacoes` |
| `agendamentos` | `id`, `negocio_id`, `cliente_id`, `profissional_id`, `item_id`, `inicio`, `fim`, `status`, `origem` (`bot` · `painel`), `preco_centavos` (o preço do dia em que marcou) |
| `tarefas` | `id`, `negocio_id`, `titulo`, `data`, `hora`, `agendamento_id`, `responsavel_id`, `feita_em` |
| `vendas` / `venda_itens` | venda com cliente opcional; itens com `quantidade` e `preco_unit_centavos` |
| `estoque_movimentos` | `item_id`, `quantidade` (+ entra, − sai), `motivo` (`venda` · `reposicao` · `ajuste`), referência |
| `caixa_lancamentos` | `data`, `tipo` (`entrada` · `estorno`), `forma`, `valor_centavos`, `agendamento_id` ou `venda_id`, `criado_por` |
| `caixa_fechamentos` | `negocio_id`, `data`, totais por forma e por profissional, `fechado_por` |
| `notificacoes` / `dispositivos` | avisos (cliente novo, agendamento, atendimento humano, reposição) e os tokens do FCM de cada celular |
| `chaves_bot` | chave do bot de cada negócio (guardada só como hash), com revogação |
| `uso_ia` | tokens de IA por negócio e por mês (controle de custo do plano) |
| `auditoria` | `negocio_id`, `usuario_id`, `acao`, `entidade`, `antes`, `depois`, `em` |

**Regras únicas por negócio:** um telefone e um e-mail aparecem uma vez só entre os clientes de cada negócio (índices únicos parciais). É isso que faz o bot saber se o cliente é novo.

### O banco garante o que não pode dar errado

**Horário sem conflito.** Uma *exclusion constraint* impede dois agendamentos ativos do mesmo profissional em horários que se sobrepõem:

```sql
-- precisa da extensão btree_gist
ALTER TABLE agendamentos ADD CONSTRAINT sem_conflito
  EXCLUDE USING gist (
    profissional_id WITH =,
    tstzrange(inicio, fim) WITH &&
  ) WHERE (status NOT IN ('cancelado', 'faltou'));
```

Se o bot e a recepção tentarem marcar o mesmo horário no mesmo segundo, **um passa e o outro recebe "horário ocupado"** com sugestões. Não depende de sorte.

**Tudo ou nada nas operações de dinheiro** (transações):

| Operação | O que acontece junto, ou nada acontece |
|---|---|
| Marcar como **atendido** | status do agendamento + lançamento no caixa + tarefa concluída |
| **Vender** um produto | venda + baixa no estoque (com trava da linha do item) + lançamento no caixa + aviso de reposição, se chegou ao mínimo |
| **Estornar** | lançamento de estorno + devolução ao estoque, se era produto |

---

## 4. Firebase: o que ele faz e o que não faz

| Serviço | Uso na suíte |
|---|---|
| **Authentication** | Login por **e-mail e senha, Google e Microsoft**. **Sem login por SMS** (é cobrado por mensagem e pode ser explorado por robôs) |
| **Cloud Messaging (FCM)** | Notificações no Android: cliente novo, agendamento novo ou cancelado, "o bot chamou você", reposição de estoque |
| **Storage** | Logomarcas e fotos dos itens, com limite de tamanho e regras por negócio |
| **Crashlytics / Analytics** | Erros e uso do app de celular |

**O que o Firebase NÃO faz aqui:** guardar dados do negócio. O Firestore não é usado. Agenda, caixa, estoque e clientes ficam no Postgres, onde há transações, consultas e custo previsível.

**Como o login conversa com o Postgres:**
- O Firebase diz **quem** a pessoa é (o `firebase_uid`).
- O backend do Next **confere o token do Firebase em cada chamada**.
- **O que ela pode fazer** (dono, gerente, funcionário) e **de qual negócio** fica na tabela `membros`, no Postgres.

**Cuidado com a conta:** configurar um **alerta de orçamento** no Google Cloud (ex.: aviso em US$ 1), porque o Firebase está ligado a um cartão.

---

## 5. Contrato da API entre a suíte e o bot

O contrato fica em `packages/contrato/openapi.yaml` e é a **fonte única**. O **Kubb** gera, a partir dele, os tipos, os schemas **Zod**, o cliente HTTP e os **hooks do TanStack Query** para a web, o celular e o motor do bot.

### Duas portas, duas formas de entrar

| Porta | Quem usa | Como se identifica |
|---|---|---|
| `/api/v1/...` | Painel web e app do celular | Token do Firebase (cookie de sessão na web, cabeçalho no celular) |
| `/api/bot/v1/...` | Motor do BotAí | **Chave do bot daquele negócio**. O bot do negócio A só enxerga o negócio A |

### O que o bot pode fazer

| Rota | Para quê |
|---|---|
| `GET /api/bot/v1/contexto` | Tudo que o bot precisa para conversar: dados do negócio, expediente, **itens disponíveis** (produto sem estoque não aparece), profissionais e o que cada um faz. Responde com `ETag` para o motor não baixar de novo o que não mudou |
| `GET /api/bot/v1/horarios-livres?item=&profissional=&data=` | Horários livres de verdade, já considerando duração, equipe, bloqueios e agendamentos |
| `GET /api/bot/v1/clientes/busca?telefone=&email=` | Esse cliente já existe? |
| `POST /api/bot/v1/clientes` | Cadastra se for novo. Se já existir, devolve o existente (`{ cliente, novo }`). Quando `novo`, **o dono é avisado** |
| `POST /api/bot/v1/agendamentos` | Marca o horário. Com `Idempotency-Key`, para nunca marcar duas vezes. Se o horário foi ocupado no meio do caminho: `409` com sugestões |
| `POST /api/bot/v1/agendamentos/{id}/cancelar` | Cancela, só se for do próprio cliente da conversa |
| `POST /api/bot/v1/atendimento-humano` | Cria o card "o cliente quer falar com uma pessoa" e avisa o dono no celular |

### O que a suíte avisa ao bot

Avisos vão para `POST {motor}/webhooks/suite`, **assinados** (HMAC), para ninguém se passar pela suíte:

| Evento | O que o bot faz |
|---|---|
| `catalogo.alterado`, `agenda.alterada` | Joga fora o cache na hora. **É assim que "o bot sabe de tudo que o dono mudou" no mesmo instante** |
| `agendamento.remarcado`, `agendamento.cancelado_pelo_negocio` | Avisa o cliente na conversa |

**Cache no motor:** o `contexto` fica no máximo 60 segundos em memória e cai na hora com o aviso acima. A suíte não é consultada a cada palavra, mas o bot nunca oferece algo desatualizado.

### Do lado do BotAí

O motor ganha **fontes de dados encaixáveis**, todas com a mesma interface:

| Bot | Fonte |
|---|---|
| Negócio **com** suíte | `FonteSuite` (esta API) |
| Negócio **sem** suíte | `FonteConfig` (o JSON de hoje) |
| Marina, Dave, agente M365 | `FonteConhecimento` (bases de conhecimento) |

O motor continua sem saber o que é uma barbearia ou um caixa.

---

## 6. Mapa de pastas (Screaming Architecture)

Abrir o projeto e a estrutura **gritar o que ele faz**: agenda, catálogo, caixa, clientes. Nada de "components", "services" e "utils" soltos na raiz.

```
tisunami-suite/
├── apps/
│   ├── web/                        Next.js: telas + backend
│   └── mobile/                     Expo (Android agora, iOS depois)
├── packages/
│   ├── contrato/                   openapi.yaml: a fonte única da API
│   ├── cliente/                    gerado pelo Kubb (tipos, Zod, hooks) — não editar à mão
│   ├── i18n/                       pt-BR, es, en (mesmos textos na web e no celular)
│   ├── tema/                       tokens visuais, geração de paleta a partir da cor do cliente
│   └── config/                     tsconfig, eslint, prettier compartilhados
├── docs/
└── turbo.json · pnpm-workspace.yaml
```

**Dentro do `apps/web/src`:**

```
src/
├── app/                                  rotas do Next: FINAS, só montam a tela ou chamam o domínio
│   ├── [locale]/(publico)/entrar/page.tsx
│   ├── [locale]/(painel)/agenda/page.tsx
│   ├── [locale]/(painel)/tarefas/page.tsx
│   ├── [locale]/(painel)/catalogo/page.tsx
│   ├── [locale]/(painel)/caixa/page.tsx
│   ├── [locale]/(painel)/clientes/page.tsx
│   ├── [locale]/(painel)/configuracoes/page.tsx
│   └── api/
│       ├── v1/agenda/.../route.ts        validam com Zod e chamam agenda/server
│       └── bot/v1/.../route.ts
│
├── agenda/                               📅 tudo da agenda mora aqui
│   ├── components/                       CalendarioSemana.tsx, CardAgendamento.tsx
│   ├── hooks/                            useAgendaDaSemana.ts, useMoverAgendamento.ts
│   ├── store/                            agenda.store.ts (Zustand: visão, filtros, profissional)
│   ├── schemas/                          agendamento.schema.ts (Zod do domínio)
│   ├── server/                           regras: horários livres, conflito, remarcar
│   ├── utils/                            cálculo de intervalos, fuso
│   ├── __tests__/
│   └── index.ts                          o que outros domínios podem usar
├── tarefas/                              ✅ mesma estrutura
├── catalogo/                             🏷️ itens, estoque, estoque mínimo
├── caixa/                                💰 lançamentos, estorno, fechamento
├── clientes/                             👥 cadastro, importação, deduplicação, LGPD
├── equipe/                               🧑‍🔧 profissionais, expedientes, bloqueios
├── notificacoes/                         🔔 avisos no painel e envio pelo FCM
├── ia/                                   🧠 IA nativa (liga/desliga, chamadas ao Claude, custo)
├── tenant/                               🎨 negócio, plano, tema, logo, idioma
├── auth/                                 🔐 Firebase, sessão, papéis e permissões
│
├── db/                                   esquema Drizzle, migrações, RLS
└── shared/                               só o que é realmente de todos
    ├── ui/                               componentes do shadcn/ui
    ├── hooks/                            useDebounce, useMediaQuery
    ├── utils/                            moeda, telefone (E.164), datas
    └── lib/                              logger, erros padrão
```

**Regras do jogo:**
1. Cada domínio é **dono das suas pastas**.
2. **Um domínio não importa as entranhas de outro**, só o `index.ts` dele. O caixa pergunta à agenda o que foi atendido por `agenda/index.ts`, nunca por `agenda/server/...`. Uma regra do ESLint garante isso.
3. **Rotas finas:** validar, chamar o domínio, responder. A regra de negócio fica no domínio, onde é testada.
4. **Tudo em português**: pastas, domínios, regras, **funções e hooks** (`calcularHorariosLivres`, `useAgendaDaSemana`, `lancarNoCaixa`). Ficam em inglês só os nomes que o próprio framework exige (`page.tsx`, `route.ts`, `index.ts`) e as palavras fixas do React (`use…`).
5. O **celular** repete as pastas de domínio (`agenda/`, `clientes/`…) e usa os mesmos hooks gerados, schemas e traduções.

---

## 7. Stack e por quê

| Camada | Escolha | Por quê |
|---|---|---|
| Web e backend | **Next.js** (App Router), rotas de API em **Node** | Um projeto só para tela e API; roda na Vercel como o site da T.I.Sunami |
| Interface | **shadcn/ui** + Tailwind | Componentes prontos e bonitos que viram código nosso, fáceis de tematizar por cliente |
| Dados do servidor | **TanStack Query** | Cache, atualização automática e estados de carregando/erro sem código repetido |
| Tabelas | **TanStack Table** | Clientes, itens e caixa com filtro, ordenação e paginação |
| Estado de tela | **Zustand** | Filtros, visão da agenda, caixa aberto: simples e sem cerimônia |
| Validação | **Zod** | A mesma regra valida a entrada da API, os formulários e a resposta |
| Geração de código | **Kubb** | Do contrato OpenAPI para tipos, Zod, cliente e hooks, na web, no celular e no bot |
| Banco | **Postgres no Neon** + **Drizzle ORM** | Transações e restrições de verdade; Drizzle é leve, próximo do SQL e funciona bem com o Neon |
| Login, avisos, arquivos | **Firebase** | Ver seção 4 |
| Celular | **Expo** (React Native) + Expo Router + EAS Build | Android agora, iOS depois sem reescrever; notificações prontas |
| Monorepo | **pnpm** + **Turborepo** | Pacotes compartilhados e builds rápidos |
| IA | **API do Claude** (SDK oficial) | Produto nosso: tokens incluídos no plano |
| Hospedagem | **Vercel** (região São Paulo) | Sem servidor para manter |

---

## 8. IA nativa

A IA está **no núcleo** do plano **Bot + Suíte IA** e pode ser **desligada** por negócio. Desligada, a suíte funciona inteira, só sem as ajudas.

| Onde | O que a IA faz |
|---|---|
| 🌅 Painel | **Resumo do dia**: "8 atendimentos, 2 clientes novos, o Léo está com a tarde livre, pomada no estoque mínimo" |
| 🏷️ Catálogo | Escreve e melhora a descrição dos itens; sugere preço com base no histórico |
| 💰 Caixa | Explica o mês: o que cresceu, o que caiu, qual serviço rende mais |
| 📦 Estoque | Sugere quanto repor, olhando o ritmo de venda |
| 👥 Clientes | Aponta **clientes sumidos** ("a Ana vinha a cada 20 dias e não aparece há 45") e sugere uma mensagem de retorno |
| 📅 Agenda | Mostra quem costuma faltar, para confirmar na véspera |

**Regras da IA:**
- **Liga e desliga** por negócio (`ia_ativa`) e pelo que o plano permite.
- **Produto nosso:** usa a nossa API do Claude, os tokens estão incluídos no plano e o consumo fica registrado em `uso_ia`, com teto por plano.
- **Mínimo de dados:** a IA recebe só o necessário para a tarefa. Nada de telefone ou e-mail quando não precisa.
- **A IA sugere, o dono decide.** Nenhuma ação com efeito externo (mandar mensagem, mudar preço) acontece sem um clique do dono.

### 🤝 O parceiro embutido (a visão "Muse")

O objetivo é um assistente que **parece totalmente inteligente porque faz as coisas de verdade**: ele não só conversa, ele **opera a suíte** pelo dono.

- **Dentro de cada aplicativo:** um painel de conversa sempre à mão no canto da suíte web. "Remarca a Ana para sexta às 15h", "quanto vendi de pomada este mês?", "me lembra de ligar pro fornecedor amanhã". O assistente usa a mesma API da suíte, com as mesmas permissões de quem está logado.
- **No celular:** uma **bolha flutuante** (como as "conversas em bolha" do Android) que fica na tela por cima de outros apps, para o dono ter o parceiro sempre por perto. Precisa de módulo nativo no Expo (API de bolhas do Android).
- **Conversa facilitadora:** respostas prontas para tocar, reação com emoji e o mesmo visual de vidro do chat do BotAí (o motor já tem isso desde 03/12/2026).
- **Mostra antes de fazer:** toda ação aparece como um cartão ("Remarcar Ana: qui 14h → sex 15h · [Confirmar]"). A IA sugere, o dono confirma.
- **Por que funciona:** a inteligência vem de **dados reais e ações reais**, não de um modelo gigante. Por isso a suíte precisa ser bonita, elegante e moderna: o assistente é tão bom quanto os aplicativos que ele opera.
- **Rosto:** um avatar com expressão fica para uma fase futura.

---

## 9. Idiomas e personalização por cliente

### Idiomas: português, espanhol e inglês
- Textos no pacote `packages/i18n`, usados pela web (**next-intl**) e pelo celular (**i18next**).
- Cada usuário escolhe o idioma, e o negócio tem um idioma padrão.
- Moeda, datas e horários formatados pelo idioma e pelo fuso do negócio.
- **Nenhum texto fixo no código.** Um teste falha se faltar uma tradução em algum dos três idiomas.

### A suíte com a cara do cliente
- **Cor principal** (e secundária, opcional): o pacote `tema` gera a paleta completa e **confere o contraste** (acessibilidade AA) antes de aceitar.
- **Logomarca:** enviada para o Firebase Storage, reduzida automaticamente, aparece no painel, no app e na tela de entrada.
- **Claro e escuro.**
- O mesmo tema vale para o **painel web**, o **app do celular** e o **widget do chat** no site do cliente.

Como o shadcn/ui trabalha com variáveis de CSS, trocar o tema é trocar as variáveis do negócio. Nenhum componente muda.

---

## 10. Entrada e login

```
 tisunami.com ──[ botão "BotAí" no header ]──▶ botaiapp.tisunami.com/entrar
                                                     │
                                  Firebase: e-mail e senha · Google · Microsoft
                                                     │
                                  backend confere o token e cria a sessão
                                                     │
                       um negócio? entra direto · vários? escolhe qual
                                                     ▼
                                              Painel do negócio
```

- **Botão "BotAí" no header do tisunami.com** leva direto ao login. O site é outro repositório (`tisunami-landing`) e **está congelado**: o botão entra quando o login da suíte existir, e só com o OK do Erling.
- A suíte mora em **`botaiapp.tisunami.com`** (nome ainda pode mudar).
- Na web, depois do login, o backend cria um **cookie de sessão seguro** (Firebase Admin). No celular, o app envia o token do Firebase em cada chamada.
- **Convite de funcionário por e-mail:** o dono convida, a pessoa cria a senha e já entra no negócio certo, com o papel certo.
- **Papéis:**

| | Dono | Gerente | Funcionário |
|---|---|---|---|
| Agenda | tudo | tudo | a própria agenda |
| Tarefas | tudo | tudo | as suas |
| Catálogo | tudo | tudo | ver |
| Caixa | tudo | lançar e ver o dia | lançar os próprios atendimentos |
| Clientes | tudo | tudo | ver e cadastrar |
| Configurações, plano, tema | sim | não | não |

*(Os papéis são uma proposta: ver seção 15.)*

---

## 11. Planos

| | **Bot** | **Bot + Agenda** | **Bot + Suíte** | **Bot + Suíte IA** |
|---|---|---|---|---|
| Chatbot (WhatsApp, site, iframe) | ✅ | ✅ | ✅ | ✅ |
| O bot lê de | configuração (JSON) | **a agenda, ao vivo** + configuração | **a suíte inteira, ao vivo** | **a suíte inteira, ao vivo** |
| 📅 Agenda (com equipe) e ✅ Tarefas | — | ✅ | ✅ | ✅ |
| 🏷️ Catálogo, 💰 Caixa, 👥 Clientes | — | — | ✅ | ✅ |
| 📱 App do celular | — | ✅ | ✅ | ✅ |
| 🎨 Tema e logo próprios | — | ✅ | ✅ | ✅ |
| 🧠 IA no núcleo da suíte | — | — | — | ✅ |

- **Bot:** a porta de entrada, como o BotAí é hoje.
- **Bot + Agenda:** para quem vive de horário marcado e ainda não precisa de caixa e estoque.
- **Bot + Suíte:** todos os aplicativos liberados.
- **Bot + Suíte IA:** todos os aplicativos com a IA no núcleo (seção 8).

### 💵 Preços (aprovados em 02/12/2026)

| | **Bot** | **Bot + Agenda** | **Bot + Suíte** | **Bot + Suíte IA** |
|---|---|---|---|---|
| **Mensalidade** | **R$ 149** | **R$ 249** | **R$ 397** | **R$ 597** |
| Respostas do bot por mês | 2.000 | 3.000 | 5.000 | 10.000 |
| Profissionais incluídos | — | 3 | 5 | 10 |
| Lembretes de horário (WhatsApp) | — | 300 | 600 | 1.000 |
| Ganchos de venda e aniversário | — | — | só dentro da conversa | **150 mensagens ativas** |
| Plano anual | 2 meses grátis | 2 meses grátis | 2 meses grátis | 2 meses grátis |

**Extras:** profissional a mais R$ 29 · pacote de +1.000 respostas R$ 39 · mensagens ativas além da franquia pelo custo da Meta + 20% · implantação assistida da suíte (importar planilhas de clientes e itens) R$ 297, opcional.

#### Quanto custa para nós (por cliente, por mês)

Premissas: Claude Haiku 5.5 (US$ 0,10 / 0,50 por milhão de tokens), dólar a R$ 5,50, ~6.500 tokens por resposta da Marina com folga de 50% para revalidações → **≈ R$ 0,007 por resposta**. Custo fixo da plataforma (Vercel Pro US$ 20, Neon ~US$ 20, servidor do motor, domínio, Firebase com alerta de gasto) ≈ **R$ 450/mês**, rateado entre ~30 clientes. Gateway + impostos (Simples) ≈ **11%** do preço. Suporte avaliado a R$ 100/hora.

| Custo | Bot | Agenda | Suíte | Suíte IA |
|---|---|---|---|---|
| Tokens do bot | R$ 14 | R$ 21 | R$ 35 | R$ 70 |
| IA no núcleo + memória de cliente | — | — | R$ 2 | R$ 10 |
| Plataforma (rateio + banco) | R$ 15 | R$ 20 | R$ 25 | R$ 30 |
| WhatsApp (lembretes utilidade R$ 0,035; marketing R$ 0,32) | R$ 5 | R$ 11 | R$ 21 | R$ 83 |
| Gateway + impostos (11%) | R$ 16 | R$ 27 | R$ 44 | R$ 66 |
| Suporte (20 · 30 · 45 · 60 min) | R$ 33 | R$ 50 | R$ 75 | R$ 100 |
| **Custo total** | **R$ 83** | **R$ 129** | **R$ 202** | **R$ 359** |
| **Sobra (margem)** | **R$ 66 (44%)** | **R$ 120 (48%)** | **R$ 195 (49%)** | **R$ 238 (40%)** |

- Os números são **teto**: com o cliente usando metade da franquia (o normal), a margem passa de 55%.
- **O maior custo é suporte, não IA.** O Dave criando o bot sozinho e a suíte autoexplicativa são o que segura a margem.
- O rateio da plataforma cai com escala: com 100 clientes, ~R$ 5 por cliente.

#### Por que o cliente paga (vale a pena para ele?)

Exemplo: barbearia com 5 barbeiros, corte a R$ 45.

| Plano | Se paga com… | O que ele ganha que não tinha |
|---|---|---|
| Bot (R$ 149) | **4 cortes** por mês | atendimento 24h; ninguém fica sem resposta de madrugada |
| Bot + Agenda (R$ 249) | **6 cortes** | o bot marca sozinho e lembra o cliente na véspera (menos falta) |
| Bot + Suíte (R$ 397) | **9 cortes** | caixa, estoque e clientes num lugar; bot que vende produto com estoque real |
| Bot + Suíte IA (R$ 597) | **14 cortes** | ganchos de recompra e aniversário: 150 mensagens com 10% de retorno = 15 vendas extras, mais o "cliente sumido" de volta |

**Referência de mercado (out/2026, valores de comparativos, conferir no site oficial):** AppBarber R$ 79,90 (1 profissional) a ~R$ 220 (6+), Trinks ~R$ 110 (1–2 profissionais) a ~R$ 299, **só agenda**, com WhatsApp cobrado à parte. Nosso Bot + Agenda custa um pouco mais que eles e já vem com um atendente com IA que marca sozinho: é o argumento de venda.
- Cada plano é uma lista de recursos ligados em `tenant/`. Subir ou descer de plano não muda código, e nenhum dado é apagado ao descer: os módulos só ficam fechados.

---

## 12. Testes

**Toda regra de negócio tem teste. Todo bug vira teste para nunca voltar.**

| Camada | Ferramenta | O que cobre |
|---|---|---|
| Regras dos domínios | **Vitest** | Horários livres, conflito, caixa, estoque, deduplicação de clientes, planos |
| Banco | **Vitest** + Postgres real em contêiner | Transações, *exclusion constraint*, Row Level Security (um negócio nunca vê o outro) |
| Componentes | **Testing Library** | Telas e formulários, nos três idiomas |
| Ponta a ponta (web) | **Playwright** | Login, marcar, atender, lançar no caixa, fechar o dia |
| Celular | **Jest** + **React Native Testing Library** | Telas e notificações |
| Contrato | Testes contra o `openapi.yaml` | A API responde exatamente o que o contrato promete; o motor do BotAí testa contra o mesmo contrato |
| Firebase | **Emuladores do Firebase** | Login e regras do Storage sem tocar na conta real |
| Traduções | Teste próprio | Nenhuma chave faltando em pt, es ou en |

- **CI no GitHub Actions:** nada entra na `main` com teste falhando, erro de tipo ou lint quebrado.
- **Meta de cobertura alta nos domínios** (`*/server`), onde está o dinheiro e a agenda.

---

## 13. Esboço das telas

### 📅 Agenda (semana)

```
┌───────────────────────────────────────────────────────────────────────────┐
│ [logo] Barbearia do Zé        Agenda  Tarefas  Catálogo  Caixa  Clientes  │
├───────────────────────────────────────────────────────────────────────────┤
│ ◀ 01–07 dez ▶   [Dia] [Semana] [Mês]     Profissional: [Todos ▾]  [+ Novo]│
├──────┬──────────────┬──────────────┬──────────────┬──────────────┬────────┤
│      │ Ter 02       │ Qua 03       │ Qui 04       │ Sex 05       │ Sáb 06 │
├──────┼──────────────┼──────────────┼──────────────┼──────────────┼────────┤
│ 09h  │┌────────────┐│              │┌────────────┐│              │        │
│      ││ João Silva ││              ││ 🤖 Ana P.   ││              │        │
│      ││ Corte · Zé ││              ││ Barba · Léo││              │        │
│ 10h  ││ ✅ chegou  ││              ││ marcado    ││   ░ almoço ░ │        │
│      │└────────────┘│              │└────────────┘│              │        │
└──────┴──────────────┴──────────────┴──────────────┴──────────────┴────────┘
  🤖 = marcado pelo chatbot
```

### ✅ Tarefas do dia

```
┌──────────────────────────────────────────────┐
│ Hoje, terça 02/12            [+ Tarefa]      │
├──────────────────────────────────────────────┤
│ 09:00  ☐ João Silva · Corte (Zé)      R$ 45  │
│ 10:30  ☐ Ana Paula · Barba (Léo)      R$ 35  │
│        ☐ Ligar para o fornecedor de pomada   │
│ 14:00  ☑ Marcos · Corte + Barba  ✓ PIX R$ 80 │
└──────────────────────────────────────────────┘
  Marcar um atendimento → "Como foi pago?" [PIX] [Dinheiro] [Débito] [Crédito]
```

### 💰 Caixa do dia

```
┌─────────────────────────────────────────────────────────┐
│ Caixa · terça 02/12                    [Fechar o dia]   │
├─────────────────────────────────────────────────────────┤
│  Total recebido  R$ 640,00                              │
│  PIX R$ 380 · Dinheiro R$ 120 · Débito R$ 90 · Créd R$50│
├─────────────────────────────────────────────────────────┤
│ 14:05  Marcos · Corte + Barba        PIX      R$ 80,00  │
│ 14:40  Pomada modeladora (1)         Dinheiro R$ 39,90  │
├─────────────────────────────────────────────────────────┤
│ ⚠️ Pomada modeladora: 2 unidades (mínimo 3). Repor?     │
└─────────────────────────────────────────────────────────┘
```

### 📱 App do celular (início)

```
┌─────────────────────────┐
│ Barbearia do Zé    🔔 3 │
├─────────────────────────┤
│ 🌅 Resumo do dia (IA)   │
│ 8 atendimentos, 2 novos │
│ clientes, Léo livre 15h │
├─────────────────────────┤
│ 🆕 Cliente novo: Paula  │
│    chegou pelo chatbot  │
│ 🙋 Ana quer falar com   │
│    você  [Abrir conversa]│
├─────────────────────────┤
│ Próximos                │
│ 10:30 Ana · Barba       │
│ 11:00 Pedro · Corte     │
├─────────────────────────┤
│ Agenda  Clientes  Caixa │
└─────────────────────────┘
```

---

## 14. Roteiro de entrega

| Fase | O que sai | Marco |
|---|---|---|
| **0 · Fundação** | Monorepo, CI, Neon, Firebase, login, negócios e papéis, tema, idiomas, shadcn | Entrar e ver o painel vazio com a cara do negócio |
| **1 · Equipe, Catálogo e Agenda** | Profissionais, expedientes, bloqueios, itens, agenda com cards e sem conflito | Marcar e remarcar pelo painel |
| **2 · Bot lendo a suíte** | API do bot v1, chaves por negócio, avisos assinados; no BotAí, a `FonteSuite` | **Piloto:** o negócio piloto do Erling, criado do zero, com o bot marcando na agenda da suíte |
| **3 · Clientes** | Cadastro, importação por planilha, deduplicação, aviso de cliente novo, LGPD | O bot cadastra e avisa sozinho |
| **4 · Tarefas e Caixa** | To-do do dia, atender e lançar, vendas, estoque, estorno, fechamento, reposição | Fechar o primeiro dia de caixa |
| **5 · App Android** | Expo: login, avisos, agenda, clientes, atendimento do bot (sem internet: só consulta) | APK instalado no celular do dono piloto |
| **6 · IA nativa (Bot + Suíte IA)** | Resumo do dia, clientes sumidos, reposição, descrições | Liga e desliga por negócio |
| **7 · Lançamento** | Botão "BotAí" no tisunami.com (com OK), planos, cobrança | Primeiro cliente pagante da suíte |

---

## 15. Decisões

### ✅ Decididas pelo Erling (02/12/2026)

| Tema | Decisão |
|---|---|
| Banco e serviços | Postgres (Neon) para os dados do negócio + Firebase para login, avisos, arquivos e erros |
| Endereço | `botaiapp.tisunami.com` (pode mudar) |
| Planos | Bot · Bot + Agenda · Bot + Suíte · Bot + Suíte IA (seção 11) |
| Ferramentas de base | Drizzle (banco) e pnpm + Turborepo (monorepo) |
| Idioma do código | Tudo em português, inclusive funções e hooks |
| Celular sem internet | Só consulta: agenda, clientes e avisos já carregados. Marcar e lançar exigem internet |
| Piloto | Um negócio piloto criado do zero pelo Erling |

### ⏳ Ainda em aberto

1. ~~Preços~~ **aprovados pelo Erling em 02/12/2026** (seção 11).
2. **Caixa e funcionário:** proposta: vira **uma chave nas configurações do negócio** ("funcionário vê o caixa do dia inteiro"), desligada por padrão (vê só os próprios lançamentos). Cada dono decide.
3. **Nome final do endereço** (`botaiapp.tisunami.com` por enquanto).

---

<div align="center">

**Suíte T.I.Sunami** · o painel que nasce junto com o seu chatbot 🌊

</div>
