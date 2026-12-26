# Plataforma de casamento: plano do projeto

Atualizado em 26/12/2026.

## Objetivo

**Criar um produto para vender a outros casais.** O casamento do casal fundador vai demorar, então ele serve como primeiro caso de uso real, sem ditar o prazo.

Posicionamento: ajudar o casal a **pagar o casamento sem se endividar**, com site, convidados e presentes conectados ao dinheiro.

## Decisões

| Tema | Situação |
|---|---|
| Foco | **Comercial** |
| Pagamento | Mercado Pago escolhido (Pix e cartão); Asaas em comparação |
| Linguagem | **C# com ASP.NET Core** (.NET 10) |
| Telas | Blazor, com páginas prontas no servidor e interatividade só onde precisa; Tailwind; PWA |
| Banco | **PostgreSQL**, com Entity Framework Core |
| Hospedagem | **Render, por enquanto (só plano pago)**, via Docker, região Virginia (não há região no Brasil) |
| Fotos | Armazenamento externo, proposta: Cloudflare R2. O disco do Render é apagado a cada publicação |
| E-mails | Proposta: Resend |
| Testes | xUnit, com foco em dinheiro e separação entre casais |
| Início do código | Madrugada, assim que o usuário enviar o script |

### Cuidados desde o início, pensando em vender
- Todo registro pertence a um "casamento", e um casal nunca acessa dados de outro.
- Valores em decimal exato, nunca em ponto flutuante.
- Dados de cartão ficam só no Mercado Pago, nunca no nosso banco.
- Confirmar pagamento pelo aviso (webhook) do Mercado Pago, validado e sem duplicar lançamento.
- LGPD: consentimento, exclusão de dados e cuidado com informações dos convidados.
- Backup e exportação dos dados.
- Marca, textos e visual próprios, sem copiar os do iCasei.

## Funcionalidades

### 1. Painel financeiro (privado)
- [ ] Login do casal
- [ ] Meta total, data do casamento e contagem regressiva
- [ ] Aportes: quem guardou, quanto e quando
- [ ] Progresso e quanto falta guardar por mês
- [ ] Orçamento por categoria: previsto x contratado x pago
- [ ] Fornecedores, contratos e contatos
- [ ] Calendário de parcelas e vencimentos
- [ ] Simulador: guardar mais, adiar a data, mudar o número de convidados
- [ ] Rendimento estimado do dinheiro guardado
- [ ] Marcos comemorativos (25%, 50%...)
- [ ] Gastos mensais do casal

### 2. Convidados
- [ ] Link individual por família, sem senha
- [ ] Confirmação de presença, acompanhantes e crianças
- [ ] Restrições alimentares
- [ ] Mensagem pronta para WhatsApp e lista de pendentes
- [ ] Mapa de mesas
- [ ] Check-in no dia

### 3. Site público
- [ ] História do casal, fotos, local com mapa, traje e hospedagem
- [ ] Contagem regressiva
- [ ] Mural de recados com aprovação
- [ ] Álbum da festa por QR Code

### 4. Presentes
- [ ] Presentes simbólicos em dinheiro
- [ ] Cotas para presentes caros
- [ ] Pagamento pelo Mercado Pago (Pix e cartão)
- [ ] Recado junto do presente e controle de agradecimentos
- [ ] Escolha de quem paga a taxa: casal ou convidado

### 5. Tudo conectado (diferencial)
- [ ] Convidado confirmado atualiza o custo previsto do buffet
- [ ] Presente recebido entra no saldo do casamento
- [ ] Pendentes geram projeção de custo mínimo e máximo

### 6. Ideias novas
- [ ] "Podemos fechar?": antes de assinar um contrato, mostra o efeito no caixa mês a mês
- [ ] Comparador de orçamentos de fornecedores, lado a lado
- [ ] Leitura de contratos por IA: extrai parcelas, multas e prazos para o casal conferir
- [ ] Presentes ligados a contas reais: "ajude a pagar o fotógrafo", com barra de progresso
- [ ] Padrinhos e família com acesso limitado e tarefas próprias
- [ ] Checklist que se ajusta à data e ao orçamento
- [ ] Modo dia da festa: cronograma, contatos e check-in, funcionando sem internet
- [ ] Votação de músicas pelos convidados
- [ ] Vaquinha de carona e hospedagem entre convidados
- [ ] Cápsula do tempo: recados liberados no primeiro aniversário
- [ ] Depois do casamento: a conta vira o painel financeiro da casa
- [ ] Médias anônimas de custo por cidade (só com muitos casais e consentimento)

### 7. Mais ideias (segunda rodada)

Para o casal
- [ ] Plano de resgate: se o casal atrasar a meta, sugere onde cortar ou quanto adiar
- [ ] Divisão justa: aporte proporcional à renda de cada um
- [ ] Contribuição dos pais e padrinhos registrada por promessa e por valor recebido
- [ ] Alerta de custos esquecidos: taxa de cartório, hora extra, gorjetas, ajustes de roupa
- [ ] Custo por convidado em tempo real ao montar a lista
- [ ] Modo surpresa: um item fica oculto para o outro (ex.: presente, vestido)

Para os convidados
- [ ] Presente em grupo: amigos dividem um presente pelo mesmo link
- [ ] Vídeo ou áudio de agradecimento enviado pelo casal
- [ ] Página do convidado com mesa, horário, mapa e traje

Para vender e crescer (**PRIORIDADE**)
- [ ] **1. Indicação:** o convidado que vai casar ganha desconto; cada festa divulga a plataforma
- [ ] **2. "Feito com..."** no rodapé do site dos casais gratuitos
- [ ] **3. Conta para cerimonialistas**, que administram vários casamentos
- [ ] **4. Outras ocasiões:** chá de panela, chá de casa nova e noivado
- [ ] 5. Modelos de site prontos por estilo (praia, campo, igreja)
- [ ] 6. Diretório de fornecedores pagos, somente quando houver volume

A base já deve nascer preparada para 1, 3 e 4: origem do cadastro, um usuário em vários eventos e tipo de evento.

## Ordem de construção
1. **Base:** contas, separação entre casais, segurança e testes
2. **Painel financeiro:** meta, aportes e orçamento
3. **Convidados e site público:** confirmação de presença e modelos de site
4. **Presentes com Mercado Pago:** taxas, estorno e contestação de cartão
5. **Piloto:** alguns casais conhecidos, de graça, para validar
6. **Venda:** planos, cobrança, termos de uso, privacidade, suporte e CNPJ
7. **Depois:** cerimonialistas, outras ocasiões, dia da festa e fornecedores

## Quanto pode render por casal (simulação, não previsão)

Dado real: presente médio de R$ 320 em 2026, [segundo o iCasei](https://revista.icasei.com.br/lista-casamento-divertida/). Não achei o total médio por casal.

Premissas nossas, a validar:
- Taxa cobrada: 2,99% no Pix e 4,99% no cartão. Descontado o Mercado Pago, sobram cerca de 2% e 1%.
- 70% dos presentes no Pix e 30% no cartão: comissão média de 1,7%.
- Cerca de 15% da receita para impostos e custos de cobrança. Confirmar com contador.

| Casal | Presentes | Plano | Comissão | Receita | Após 15% |
|---|---|---|---|---|---|
| Pequeno | 15 (R$ 4.800) | Grátis | R$ 82 | R$ 82 | R$ 69 |
| Médio | 40 (R$ 12.800) | R$ 99 | R$ 218 | R$ 317 | R$ 269 |
| Grande | 80 (R$ 25.600) | R$ 199 | R$ 435 | R$ 634 | R$ 539 |

Mistura de 60% pequenos, 30% médios e 10% grandes: cerca de R$ 207 por casal, ou **R$ 176 após 15%**.

| Casais por ano | Receita | Após 15% |
|---|---|---|
| 100 | R$ 20,7 mil | R$ 17,6 mil |
| 500 | R$ 103,7 mil | R$ 88,1 mil |
| 1.000 | R$ 207,4 mil | R$ 176,3 mil |

Ainda não desconta anúncios, hospedagem, suporte, estornos nem o tempo de trabalho. Casal que não recebe presentes pela plataforma e usa o plano grátis rende R$ 0.

## Mercado (pesquisa de 26/12/2026)

### iCasei: planos
Pagamento único pelo período contratado, não mensalidade.

| Plano | Preço | Tarifa sobre presentes |
|---|---|---|
| Basic | Grátis por 6 meses | 3,89% a 3,79% |
| Classic | A partir de R$ 79,90 por 3 meses | 3,85% a 3,75% |
| Black | A partir de R$ 149,90 por 3 meses | 3,79% a 3,69% |
| Tailor Made | R$ 1.999,90 por 12 meses | 3,79% a 3,69% |

- A tarifa cai conforme o total arrecadado (faixas de R$ 4 mil e R$ 8 mil).
- O casal escolhe se ele ou o convidado paga.
- Pix liberado na hora; cartão, em 12 dias.
- Fontes: [planos](https://suporte.icasei.com.br/hc/pt-br/articles/360020817531-Planos-iCasei-entenda-as-diferencas-entre-os-recursos-e-valores), [tarifas](https://www.icasei.com.br/tarifas-e-condicoes)

O que cada plano libera:
- **Basic:** site, lista de presentes, confirmação online, aplicativo, suporte por e-mail
- **Classic:** + confirmação por telefone, páginas ilimitadas, layouts exclusivos, playlist
- **Black:** + domínio próprio, suporte e confirmação por WhatsApp, convite interativo, telão, ajuda para montar o site
- **Tailor Made:** + layout, convite e monograma feitos por designers

### Outras plataformas

| Plataforma | Plano | Taxa sobre presentes | Outras receitas |
|---|---|---|---|
| [Casar.com](https://www.casar.com/precos-e-servicos/) | Grátis, sem plano pago | 3,89% | Endereço próprio a partir de R$ 59,90; baixar o site, R$ 39,90 |
| [Lejour](https://lejour.com.br/) | Grátis, Premium e Pro (pagamento único; preço não encontrado) | 3,89% / 3,29% / a partir de 2,99% | Parceria com a Fast Shop |
| [Joy](https://withjoy.com/pricing) (EUA) | Grátis | Sem taxa nos fundos em dinheiro | Venda de produtos da própria loja, extras, fornecedores |
| [Casamentos.com.br](https://www.casamentos.com.br/emp-AccesoPremium.php) | Grátis | Não pesquisado | Fornecedores pagam por destaque |

- Nas brasileiras acima, o casal escolhe quem paga a taxa.
- Zankyou e Zola não puderam ser consultadas.
- **Lição:** o site básico já é grátis no mercado. O plano pago precisa vender o que os outros não têm: o planejamento financeiro.

### Mercado Pago
**Confirmar na conta antes de decidir preço:** a página oficial de custos não abriu na pesquisa, e as fontes divergem no cartão.
- Pix: cerca de 0,99%
- Cartão: cerca de 4,99% na hora, 4,49% em 14 dias, 3,99% em 30 dias (outra fonte cita 2,95% em 30 dias)
- Fontes: [blog do Mercado Pago](https://www.mercadopago.com.br/blog/implemente-checkout-mercado-pago-woocommerce), [comparativo de terceiros](https://nacao.digital/blog/gateway-de-pagamento/)
- [Split de pagamentos](https://www.mercadopago.com.br/developers/pt/docs/split-payments/split-1-1/integration-configuration/integrate-marketplace): separa a nossa comissão automaticamente. Cada casal precisa conectar a própria conta Mercado Pago.

### Conta de exemplo: R$ 15.000 em presentes, plano Classic
- Tarifa do iCasei: R$ 154,00 + R$ 151,60 + R$ 262,50 = R$ 568,10
- Com o plano de R$ 79,90: R$ 648,00 de receita por casal
- Custo de processamento às taxas acima: cerca de R$ 149 se tudo for Pix; R$ 599 se tudo for cartão em 30 dias

## Custos de operação (pesquisa de 26/12/2026)

Calculado a R$ 6,00 por dólar, com folga para impostos e spread (câmbio do dia: R$ 5,65).

**Com o Render (escolha atual):** site US$ 7 + banco US$ 6 = US$ 13, cerca de R$ 78 por mês no lançamento.
- Site grátis dorme após 15 minutos sem visitas e leva cerca de 1 minuto para voltar.
- Banco grátis vence em 30 dias e não tem backup: só para teste, nunca com dados reais.
- Fontes: [preços](https://render.com/pricing), [plano grátis](https://render.com/docs/free), [regiões](https://render.com/docs/regions)

Tabela anterior, com Vercel e Supabase, mantida para comparação:

| Fase | O que pagar | Por mês |
|---|---|---|
| Desenvolvimento no computador | Só o domínio, cerca de R$ 40 por ano | ~R$ 3 |
| Lançamento | Vercel Pro US$ 20 + Supabase Pro US$ 25 | ~R$ 270 |
| 100 casais ativos | + Resend Pro US$ 20 | ~R$ 390 |
| 500 casais ativos | ~US$ 110 (estimativa) | ~R$ 660 |
| 1.000 casais ativos | ~US$ 200 (estimativa) | ~R$ 1.200 |

- Não inclui anúncios, contador, CNPJ, suporte nem IA para ler contratos.
- Fotos são o principal risco de custo: limitar tamanho e quantidade por casal.
- Vercel grátis é [só para uso pessoal ou não comercial](https://vercel.com/legal/terms).
- Supabase grátis pausa após 1 semana sem uso e não tem backup automático.
- Empate só da infraestrutura no lançamento: R$ 3.240 por ano / R$ 176 por casal = cerca de 19 casais por ano.
- Fontes: [Vercel](https://vercel.com/pricing), [Supabase](https://supabase.com/pricing), [Resend](https://resend.com/pricing). Domínio: valor de terceiros, a conferir.

## Taxas de pagamento: regras para o produto

Exemplo com um presente de R$ 320:

| Forma | Mercado Pago | Taxa total cobrada | Sobra para nós |
|---|---|---|---|
| Pix | 0,99% = R$ 3,17 | 2,99% = R$ 9,57 | R$ 6,40 |
| Cartão, liberação em 30 dias | 3,99% = R$ 12,77 | 4,99% = R$ 15,97 | R$ 3,20 |
| Cartão, liberação na hora | 4,99% = R$ 15,97 | 4,99% = R$ 15,97 | R$ 0 |

- Pix é a opção em destaque.
- Cartão com liberação em 30 dias. Se o casal quiser antes, a taxa sobe.
- Parcelamento com juros pagos pelo convidado. Em 12x sem juros, o custo extra seria de cerca de 17,28%, segundo fonte de terceiros.
- Prever contestação de cartão: o dinheiro pode ter que ser devolvido. Tarifa não encontrada.
- **As páginas de taxas do Mercado Pago recusaram o acesso (erro 403).** Conferir no painel: Seu negócio > Custos > Checkouts.

## Como ganhar dinheiro: modelo proposto

Substitui os preços da simulação anterior, que fica só como histórico.

| Fonte | Preço proposto |
|---|---|
| Plano Grátis | Site, convidados, presentes e meta simples. Taxa: Pix 3,49%, cartão 4,99% |
| Plano Completo | R$ 149 uma vez, até o casamento. Painel financeiro completo e domínio. Taxa: Pix 2,49%, cartão 4,99% |
| Cerimonialista | R$ 99 por mês, vários casamentos |
| Depois | Outras ocasiões, extras avulsos, fornecedores |

**Fórmula:** presentes x (nossa taxa - taxa do Mercado Pago) + plano

### Taxas do Mercado Pago usadas nas contas

Recebidas de outro chat em 26/12/2026. São resultados de busca que citam a [página de ajuda](https://www.mercadopago.com.br/ajuda/33399), que não pôde ser aberta. **Estimativa: confirmar no painel da conta.**

- Pix 0,99% | Boleto R$ 3,49 fixo
- Cartão: 4,98% na hora, 4,49% em 14 dias, 3,98% em 30 dias
- Parcelamento sem juros: fontes divergem (12x entre 14,80% e 17,28%)
- Contestação e saldo Mercado Pago: não encontrados

Casal com R$ 12.800 em presentes, 70% Pix e 30% cartão, cobrando 4,99% no cartão:

| Liberação do cartão | Grátis | Completo |
|---|---|---|
| 30 dias (3,98%) | R$ 263 | R$ 322 |
| 14 dias (4,49%) | R$ 243 | R$ 303 |
| Na hora (4,98%) | R$ 224 | R$ 284 |

**Regra proposta:** cartão a 4,99% com liberação em 30 dias, ou 5,99% na hora. Assim a margem fica perto de 1% nos dois casos.

Primeiro ano hipotético, 100 casais (80 grátis, metade deles sem receber presentes, e 20 Completo) e 5 cerimonialistas, após 15% e infraestrutura:
- Cartão em 30 dias: cerca de R$ 14.781
- Pior caso, tudo na hora sem subir a taxa: cerca de R$ 12.822
- Sem descontar anúncios, contador, suporte e tempo de trabalho

## Como reduzir a taxa do cartão (pesquisa de 26/12/2026)

Custo de um presente de R$ 320 no crédito à vista:

| Meio | Taxa | Custo | Recebe em | Divide com o casal? |
|---|---|---|---|---|
| Asaas* | 2,99% + R$ 0,49 | R$ 10,06 | ~32 dias | A confirmar |
| Mercado Pago | 3,98% | R$ 12,74 | 30 dias | Sim |
| Stripe | 3,99% + R$ 0,39 | R$ 13,16 | A confirmar | Sim, com custos extras |
| PagBank | 3,99% + R$ 0,40 | R$ 13,17 | 30 dias | Sim |
| Pagar.me | 4,19% | R$ 13,41 | 2 dias; vendedor novo pode esperar até 30 | No plano Flex |
| InfinitePay | 4,20% | R$ 13,44 | 1 dia útil | Não encontrado |
| Mercado Pago | 4,98% | R$ 15,94 | Na hora | Sim |

*Cartão do Asaas vem de [fonte de terceiros](https://nacao.digital/blog/gateway-de-pagamento/). Demais: [Stripe](https://stripe.com/br/pricing), [PagBank](https://pagbank.com.br/para-seu-negocio/online/checkout), [Pagar.me](https://pagar.me/ofertas), [InfinitePay](https://www.infinitepay.io/link-de-pagamento).

- **Asaas é o principal candidato a comparar com o Mercado Pago.** O Pix é valor fixo (R$ 0,99 a R$ 1,99, [página oficial](https://www.asaas.com/precos-e-taxas)): bom em presente grande, ruim em pequeno.
- No casal de R$ 12.800, com Pix a R$ 1,99: custo cai de R$ 242 para R$ 176, cerca de R$ 65 a mais para nós.
- Confirmar com o Asaas: taxa do cartão, divisão de pagamento, contestação e abertura de conta para cada casal.
- Construir o pagamento de forma que o provedor possa ser trocado.
- Cobrar mais no cartão que no Pix é [permitido pela Lei 13.455/2017](https://planalto.gov.br/ccivil_03/_ato2015-2018/2017/lei/l13455.htm), informando antes. Há projeto no Senado para revogá-la.
- Negociar taxas quando houver volume.

## O que o usuário já usa e lições do Amorlize

Informado pelo chat da refatoração em 26/12/2026; preferências a confirmar com o usuário.

**Serviços em uso no Amorlize:** Render grátis, Neon (PostgreSQL 17), Brevo (e-mail), Cloudinary (fotos), Cloudflare, registro.br, GitHub, UptimeRobot. Podem substituir Resend e R2 aqui, com **projetos e chaves próprios**.

**Travas**
- **Não publicar no Render grátis da mesma conta:** as 750 h por mês já estão quase todas em uso, e estourar derruba também o Amorlize.
- **Nunca compartilhar banco nem DATABASE_URL** com outro projeto. Isso já deixou o Amorlize fora do ar por 10 dias.
- Conferir o nome do banco antes de rodar migrações. Role e banco locais próprios.
- Docker pode falhar nesta máquina: desenvolver sem depender dele.

**Mercado Pago**
- Um único caminho de aprovação, com trava no banco e sem duplicar.
- Preço sempre definido no servidor; aceitar só os campos esperados do formulário.
- Validar a assinatura do aviso (x-signature) e consultar o pagamento: referência, valor e moeda.
- Aviso atrasado não desfaz pagamento aprovado; estorno é tratado à parte.
- Ao trocar Pix por cartão, o cancelamento do Pix antigo não derruba o pedido.
- Não trocar plano de pedido já aprovado sem cobrar.
- Mercado Pago fora do ar: responder 503 e tentar de novo. Pagamento inexistente no aviso: responder 200.
- O aviso espera cerca de 22 s: servidor que dorme pode perdê-lo.

**Preferências relatadas**
- Português simples, celular primeiro, testar de verdade antes de publicar.
- Commits só no nome do usuário, sem coautor nem rodapé de ferramenta.
- Sem custo extra por enquanto. Preços, promessas, reembolso, exclusão de dados e publicação são decisão dele.

## Perguntas em aberto
- Visual próprio ou parecido com o do Amorlize (roxo em fundo escuro)?
- Alguma ligação de marca ou conta com o Amorlize?
- Confirmar no painel do Mercado Pago: prazo configurado, taxa de cada meio, parcelamento e contestação
- Experiência atual com programação?
- Nome da plataforma?
- Quais casais conhecidos poderiam participar do piloto?
