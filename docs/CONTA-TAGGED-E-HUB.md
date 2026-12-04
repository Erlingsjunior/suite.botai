# 🌊 Conta T.I.Sunami e Hub

> **v2 · 04/12/2026** · com as decisões do Erling (seção 11).
> Um login só para todo o universo T.I.Sunami. **A Tagged é a porta de entrada**: a conta mora no Firebase da Tagged, e cada produto se desbloqueia por ela.

---

## 1. A ideia em 30 segundos

- A pessoa tem **uma Conta T.I.Sunami** (a mesma da Tagged) e com ela entra em tudo: Tagged, Blimey, Karmika e a Suíte do chatbot (BotAí).
- **Entrar não é ter acesso.** Cada produto confere se está liberado na conta. Se não está, mostra "Você ainda não tem X: teste grátis / compre" em vez do produto.
- Em **tisunami.com/conta** (com **tisunami.com/login** para entrar) fica o **Hub**: a casa da pessoa no universo T.I.Sunami. Ali ela vê o que tem e o que não tem, assina, compra, coloca saldo na conta, baixa os apps, e conta com a **Marina** para ajudar.
- A Tagged mostra de onde veio: no perfil, **"A Tagged é um produto T.I.Sunami · Saiba mais"**.
- **Prumo fica de fora por enquanto** (o Erling vai reavaliar como ele está feito).

```mermaid
flowchart LR
    P((👤 Pessoa)) -->|tisunami.com/login| C[🌊 Conta T.I.Sunami<br/>Firebase da Tagged]
    C --> H[🏠 Hub tisunami.com/conta]
    C --> TG[📱 Tagged]
    C --> BL[🛒 Blimey]
    C --> KA[🎮 Karmika]
    C --> SU[🗂️ Suíte BotAí]
    D[(🔐 Direitos da conta<br/>o que está liberado)] --- C
    H -->|assina, compra, recarrega| D
```

---

## 2. Os três blocos

| Bloco | O que é | Quem é dono |
|---|---|---|
| **Identidade** | Quem a pessoa é: e-mail, Google, senha, foto, nome | Firebase Auth do projeto da **Tagged** (`taggedapp-12645`) |
| **Direitos** | O que ela pode usar: produto, plano, status, até quando, compras, saldo em R$ | Firestore do projeto da Tagged, coleção `contas`. **Só o servidor escreve** |
| **Dados de cada produto** | Agenda, posts, partidas, anúncios… | Cada produto, no seu próprio banco |

---

## 3. Identidade: como cada produto entra

| Produto | Projeto Firebase | Como entra |
|---|---|---|
| **Hub** (tisunami.com) | Tagged | Direto no Auth da Tagged |
| **Suíte** (suite.tisunami.com) | Tagged | Direto no Auth da Tagged |
| **Tagged** | Tagged | Já é assim hoje |
| **Blimey** | `blimey-app-2026` (separado) | **Troca de login**, ver abaixo |
| **Karmika** | não tem login (conta gerada por máquina) | Ganha o botão "Entrar com a Conta T.I.Sunami"; a conta por máquina é ligada na primeira vez |

**Troca de login** (caminho padrão do Firebase para projetos separados):
1. O app faz login no projeto da Tagged.
2. Manda o ID token para uma função do **próprio projeto** (`trocarLogin`).
3. A função confere o token e devolve um token do projeto dela **com o mesmo ID de usuário**.
4. O app entra no próprio Firebase. As regras do banco dele continuam como estão.

Quem já tem conta no Blimey é ligado pelo e-mail confirmado no primeiro login. Nada se perde.

**Na tela de login de cada produto:** "Entre com sua Conta T.I.Sunami · é a mesma da Tagged".

---

## 4. Direitos: o que está liberado na conta

| Caminho | Para quê |
|---|---|
| `contas/{uid}` | Resumo: nome, criado em, `saldoCentavos` (saldo em R$ para gastar em qualquer produto) |
| `contas/{uid}/produtos/{produto}` | Assinaturas e acessos: `plano`, `status` (`teste` · `ativo` · `atrasado` · `pausado` · `cancelado`), `testeAte`, `renovaEm`, `ate`, `origem`, `cobrancaId` |
| `contas/{uid}/compras/{id}` | Compras avulsas (itens do Karmika, impulsos da Tagged), com `produto`, `item`, `valorCentavos`, `status`, `entregueEm` |
| `contas/{uid}/extrato/{id}` | Cada entrada e saída do saldo: `tipo` (`recarga` · `pagamento` · `estorno`), `valorCentavos`, `produto`, `cobrancaId`, `em`. **Nunca se apaga; erro vira estorno** |

**Regras:**
- A pessoa **lê** só os próprios direitos. **Ninguém escreve pelo app**: só funções do servidor, depois de um PIX confirmado, de um teste ou de um cancelamento.
- Cada produto confere os direitos **no login e ao abrir**.
- **Migração da Tagged:** o Premium de hoje (`users.premiumUntil`, `users.lifetimePremium`, `users.professional`) passa a ser lido de `contas/{uid}/produtos/tagged`. Durante a transição, as funções escrevem nos dois lugares. `useUserCapabilities` passa a olhar a conta.

---

## 5. O Hub

### tisunami.com/login
Entrar ou criar a Conta T.I.Sunami (e-mail ou Google). Depois do login, vai para `/conta`.

### tisunami.com/conta (página inicial)
- **Quem você é:** foto, nome, e-mail.
- **Seus produtos** ✅: cada card com status ("Teste até 11/12", "Ativo · renova 05/01") e o botão certo: *Abrir*, *Baixar*, *Jogar*.
- **Descubra** 🔒: os produtos que ela ainda não tem, com *Testar 7 dias* ou *Comprar*.
- **Saldo** 💰: quanto tem na conta, *Colocar saldo* (por PIX) e o extrato.
- **Marina** 💬 num canto: tira dúvidas, compara planos, ajuda a escolher. **Ela sugere, a pessoa confirma.**

### Uma página por produto

| Página | O que tem |
|---|---|
| `/conta/suite` | Plano do chatbot + suíte (Bot · Bot + Agenda · Bot + Suíte · Bot + Suíte IA), teste de 7 dias de qualquer combinação, trocar de plano, abrir a suíte, falar com o **Dave** para criar ou ajustar o bot |
| `/conta/tagged` | **Premium** (TagStudio, IA ilimitada, letreiro 3×/semana, mais limites), **impulsionar publicações** (post, taggy, notícia, campanha, evento), **anúncios no letreiro** além da cota, baixar o app |
| `/conta/karmika` | Baixar o jogo, **loja fora do jogo** (pacotes, brasões, montarias, pets, engenhocas, utilidades, mobília), Bênção de Marghar (grátis durante os testes), histórico de compras |
| `/conta/blimey` | Baixar o app (não tem nada pago) |
| `/conta/pagamentos` | Todos os PIX: pendentes, pagos, recibos |
| `/conta/seguranca` | Senha, Google, sair de todos os aparelhos, **apagar a conta** (LGPD) |

---

## 6. O que se compra (levantado no código em 04/12/2026)

### Tagged
| Item | Hoje no código | No Hub |
|---|---|---|
| **Premium** (libera TagStudio, IA ilimitada, edição depois de publicar, áudio, mais menções, 3 anúncios/semana no letreiro) | Pedido `proRequests` que o admin aprova à mão; **R$ 19,90/mês** (o código dizia 29,90: corrigido na sessão da Tagged) | Assinatura mensal por PIX |
| **Impulso** (post, taggy, notícia, campanha, evento; 7 dias) | Pedido grátis "em testes" (`services/boostService.ts`) | Compra avulsa por PIX |
| **Letreiro** além da cota (texto de 70 caracteres, 24h) | Bloqueado com "serão pagos (em breve)" | Compra avulsa por PIX |
| **Tagged Intelligence** (para organizações) | Só no documento: R$ 39,90/mês | Decidir depois |


### Karmika
| Item | Preço hoje |
|---|---|
| Jogo Base / Pacote I / II / III / Fundador | R$ 19,90 / 24,90 / 29,90 / 49,90 / 289,90 (upgrade paga a diferença) |
| Brasões das facções | R$ 5,90 a 15,90 |
| Montarias (aparência) | R$ 7,90 a 19,90 |
| Pets | R$ 3,90 / 5,90 |
| Engenhocas (15 ou 30 dias) | R$ 4,90 a 16,90 |
| Utilidades | R$ 1,90 a 4,90 |
| Mobília | preço por peça (`client/src/decor.ts`) |
| Bênção de Marghar (premium) | **Grátis enquanto o jogo está em testes** (presente para todos); os planos de R$ 9,90 / 24,90 / 84,90 ficam guardados para depois |

**Atenção:** hoje as compras do Karmika ficam **só no navegador ou no PC** (`localStorage`), e o PIX é decorativo (`BETA_FREE = true`). Para vender de verdade, a compra passa a ser **confirmada no servidor** (`contas/{uid}/compras`) e o jogo entrega o item quando a conta mostra que foi pago.

### Suíte BotAí
Os 4 planos e o teste de 7 dias da seção 11 do [desenho da suíte](DESENHO-DA-SUITE.md#11-planos).

---

## 7. Como se paga: só PIX

- **Decisão:** por enquanto **só PIX, sem integração com banco**. É o mesmo modelo do BotAí:
  1. A pessoa escolhe no Hub e vê a chave PIX e o valor.
  2. Paga e (opcional) anexa o comprovante.
  3. O Erling confirma num painel de admin, e a função `confirmarPagamento` libera o direito.
- **Saldo da conta ("colocar créditos"):** a pessoa coloca um valor em R$ na conta por PIX (mesmo fluxo acima, função `confirmarRecarga`). Depois paga o Premium, um impulso, um item do Karmika ou a Suíte **com o saldo**, num clique, pela função `pagarComSaldo`, que confere o valor, desconta e libera o direito numa operação só. **Não é moeda própria: é real, 1 para 1.** Antes de abrir para o público, conferir com o contador as regras de guardar dinheiro de cliente (devolução do saldo que sobrar, limite de valor).
- **Teste de 7 dias:** a função `concederTeste` cria o direito com `status: teste`. Um teste por produto por conta.
- **Depois (sem data):** com CNPJ ou gateway, a confirmação passa a ser automática por webhook, e nada muda para a pessoa.
- **Compras dentro dos apps Android:** a Google Play tem regras próprias para itens digitais comprados **dentro** do app. Comprar pelo Hub, no site, é o caminho mais simples. **Conferir a política da Play antes de pôr botão de compra dentro da Tagged ou do Karmika.**

---

## 8. A Tagged mostra o universo

- **No perfil:** "A Tagged é um produto T.I.Sunami · Saiba mais" → tisunami.com.
- **Logo abaixo:** "Sua conta abre todo o universo T.I.Sunami" → tisunami.com/conta.
- **Na tela de login:** um texto curto de que a mesma conta vale nos outros produtos.

---

## 9. Onde mora cada parte

| Parte | Onde |
|---|---|
| Login e direitos | Projeto Firebase da **Tagged** (Auth + Firestore + as Cloud Functions que já existem em `functions/`) |
| `concederTeste`, `confirmarPagamento`, `confirmarRecarga`, `pagarComSaldo`, `cancelar` | Cloud Functions da Tagged |
| `trocarLogin` | Cloud Function em cada projeto separado (Blimey) |
| Hub `/login` e `/conta` + painel de admin dos PIX | **tisunami-landing** (Vercel) |
| Suíte | `suite.tisunami.com` (este repositório) |

---

## 10. Segurança e LGPD

- **Uma conta para tudo aumenta o estrago se ela for roubada:** e-mail confirmado obrigatório, login com Google, aviso de novo aparelho, e verificação em duas etapas opcional depois.
- **Dados de backend não aparecem para o app.** Direitos, saldos e cobranças não são graváveis nem legíveis além do que a pessoa precisa ver. ⚠️ Hoje a Tagged deixa o dono de uma carteira profissional (`proWallets`) mudar o próprio saldo: **a correção foi pedida à sessão de segurança da Tagged em 04/12/2026**.
- **Cada produto vê só o que precisa** da conta (nome, e-mail, foto).
- **Apagar a conta** no Hub apaga ou anonimiza em todos os produtos.
- **Nenhum produto guarda cartão ou dados bancários.** Só o ID da cobrança e o status.

---

## 11. Decisões do Erling (04/12/2026)

| # | Pergunta | Decisão |
|---|---|---|
| 1 | Nome na tela | **Conta T.I.Sunami** (é a mesma da Tagged) |
| 2 | Endereço | **tisunami.com/login** para entrar e **tisunami.com/conta** para o Hub |
| 3 | Prumo | **Fora por enquanto**: o Erling vai reavaliar |
| 4 | Tagged e Blimey pagos? | **Tagged sim:** Premium (TagStudio), impulso de publicações, letreiro (R$ 19,90 o Premium). **Blimey não tem nada pago** |
| 5 | Loja do Karmika | Vende muita coisa, mais o premium: levantado no código (seção 6) |
| 6 | Meio de pagamento | **Só PIX**, sem integração com banco por enquanto |
| 7 | Bênção de Marghar | **Grátis enquanto o Karmika está em testes** |
| 8 | Créditos | **Saldo em R$ na conta**, colocado por PIX, para pagar Premium e comprar produtos. Não é moeda própria |


---

## 12. Ordem de construção

| # | Etapa | Pronto quando |
|---|---|---|
| 1 | **Fechar a carteira da Tagged** (regra do `proWallets`) | O app não consegue mais mudar saldo |
| 2 | **Direitos na conta:** coleção `contas`, regras, `concederTeste` e `confirmarPagamento` | Uma conta ganha "Suíte em teste" e perde quando vence |
| 3 | **Suíte com a Conta T.I.Sunami:** login + trava + primeiro acesso | Entrar em suite.tisunami.com; sem direito, não vê o painel |
| 4 | **Hub v1:** `/login`, `/conta`, `/conta/suite`, `/conta/pagamentos`, saldo, painel de PIX, Marina | Testar a Suíte 7 dias, colocar saldo e pagar pelo Hub |
| 5 | **Tagged no Hub:** Premium, impulso e letreiro lidos da conta + "produto T.I.Sunami" no perfil | Comprar o Premium por PIX no Hub e o app reconhecer |
| 6 | **Karmika no Hub:** login + compras confirmadas no servidor | Comprar um item no Hub e ele chegar no jogo |
| 7 | **Blimey** com troca de login | Entrar com a Conta T.I.Sunami sem perder a conta antiga |
