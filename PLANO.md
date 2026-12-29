# Plataforma de casamento: plano do projeto

Atualizado em 27/12/2026.

## Objetivo

**Criar um produto para vender a outros casais.** O casamento do casal fundador vai demorar, então ele serve como primeiro caso de uso real, sem ditar o prazo.

Posicionamento: ajudar o casal a **pagar o casamento sem se endividar**, com site, convidados e presentes conectados ao dinheiro.

## Decisões

| Tema | Situação |
|---|---|
| Foco | **Comercial** |
| Pagamento | Mercado Pago escolhido (Pix e cartão); Asaas em comparação |
| Linguagem | **C# com ASP.NET Core** (.NET 10) |
| Telas | Blazor, com páginas prontas no servidor e interatividade só onde precisa; Tailwind; PWA. **Atualização de 27/12: saíram Blazor e Tailwind.** As telas são Astro com React, em JavaScript, e o visual é próprio |
| Banco | **PostgreSQL**, com Entity Framework Core |
| Hospedagem | **Render, por enquanto (só plano pago)**, via Docker, região Virginia (não há região no Brasil). **Atualização de 27/12/2026: por pedido do dono, começa no plano grátis, com o banco no Neon grátis; passos e limites no PUBLICAR.md** |
| Fotos | **Cloudinary** (atualização da noite; antes a proposta era Cloudflare R2). O disco do Render é apagado a cada publicação |
| E-mails | **Brevo** (atualização da noite; antes a proposta era Resend) |
| Testes | xUnit, com foco em dinheiro e separação entre casais |
| Início do código | Madrugada, assim que o usuário enviar o script. Atualização da noite: feito, veja "Resultado da noite" no fim |
| Domínio | Fica para depois, por decisão do usuário |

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
- [x] Login do casal
- [ ] Meta total, data do casamento e contagem regressiva (atualização da noite: meta e data prontas; falta a contagem regressiva)
- [x] Aportes: quem guardou, quanto e quando
- [x] Progresso e quanto falta guardar por mês
- [x] Orçamento por categoria: previsto x contratado x pago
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
- [x] "Podemos fechar?": antes de assinar um contrato, mostra o efeito no caixa mês a mês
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
| 100 casais ativos | + Resend Pro US$ 20 (agora Brevo, valor a conferir) | ~R$ 390 |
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
- Atualização da noite: o código usa visual próprio e nome provisório; veja as decisões no fim.
- Visual próprio ou parecido com o do Amorlize (roxo em fundo escuro)?
- Alguma ligação de marca ou conta com o Amorlize?
- Confirmar no painel do Mercado Pago: prazo configurado, taxa de cada meio, parcelamento e contestação
- Experiência atual com programação?
- Nome da plataforma?
- Quais casais conhecidos poderiam participar do piloto?

---

# Resultado da noite de 26/12/2026

Nada acima foi apagado. O que mudou está marcado com "Atualização da noite".

## Decisões que esperam você, em ordem
1. **Visual:** ficar com o C (Mesa posta), ou trocar para A ou B?
2. **Nome:** "Já Cabe" ou outro da lista? Antes de comprar o domínio, alguém precisa consultar o INPI.
3. **Ideias principais:** aprovar as 3 e a ordem para construir as próximas.
4. **Dinheiro do presente:** cair direto na conta do casal ou passar pela plataforma? Precisa de um advogado.
5. **Chaves próprias:** criar contas ou chaves só deste projeto no Cloudinary e no Brevo.
6. **Publicação:** plano pago do Render e domínio, quando quiser mostrar a alguém.

## As 3 ideias principais
| | 1. Se fosse hoje | 2. Presente com mês marcado | 3. Esta foto foi você |
|---|---|---|---|
| O que é | A tela mostra a festa que já cabe no dinheiro guardado, na ordem que o casal escolheu, até o nome de quem ganhou lugar | O convidado escolhe quanto dar e em que mês. No dia, recebe um lembrete com o Pix pronto | O presente fica ligado a uma parte da festa. Depois, o convidado recebe a foto do que ajudou a pagar |
| Quem usa | Casal | Convidado | Convidado e casal |
| Por que é diferente | Troca "faltam R$ 22 mil" por "a vó já tem lugar" | O presente chega antes das parcelas, não só depois da festa | O agradecimento vai para o grupo da família e leva a marca junto |
| Quem faz parecido | Não encontramos em 4 buscas. Vizinhos: [Visu](https://visu.network/br/ferramentas/orcamento-de-casamento/), [WedBudget](https://apps.apple.com/app/id6717596572) | Existem partes separadas: [parcelar no cartão](https://intercom.help/festeggiare/pt-BR/articles/8754512-convidados-metodos-de-pagamento-disponiveis), Pix agendado do banco | Existe na lua de mel: [Wanderable](https://techcrunch.com/2013/04/16/honeymoon-registry-wanderable-comes-to-iphone-lets-couples-edit-registries-send-out-thank-yous-on-the-go) |
| Como ajuda a vender | É a tela que se mostra a um amigo | Dá motivo para abrir a lista meses antes | O convidado divulga sem ninguém pedir |
| Dificuldade | Média, **já construída** | Média | Média |
| Risco | Prometer demais. Usar "cabe", nunca "garantido" | Intenção não é dívida nem dinheiro recebido; imposto de doação varia por estado | Imagem de outras pessoas e de crianças |

## As outras 7
| Ideia | O que é e quem usa | Por que é diferente, e quem faz parecido | Como ajuda a vender | Dificuldade e risco |
|---|---|---|---|---|
| A data que o nosso bolso escolheu | O casal informa renda e dívidas e recebe 3 datas em que casa sem dever | Inverte a pergunta. Parecido: [Depobudget](https://depobudget.com/can-i) | Ferramenta grátis antes do cadastro | Média. Renda é dado pessoal; é estimativa, não consultoria |
| Desistir sem culpa até sexta | O convidado reconfirma antes do prazo do buffet, com "vou" e "não vou" iguais | Liga a pergunta ao contrato. Parecido: [Partiful](https://help.partiful.com/hc/en-us/articles/26503173407899) | Economia que dá para medir | Média. A data precisa estar certa no contrato |
| Parcela de mentira | O casal ensaia a parcela por 30 a 60 dias antes de assinar | Método conhecido em [finanças pessoais](https://www.ynab.com/blog/a-sneaky-powerful-way-to-determine-if-you-can-afford-that-new-car), não achado para casamento | Combina com a promessa "sem dívida" | Baixa. Pode perder o preço ou a data do fornecedor |
| Proposta que cabe no mês | O fornecedor manda a proposta por link; o casal move as parcelas | O casal negocia sem contar o salário. Parecido: [HoneyBook](https://help.honeybook.com/en/articles/9247019) | O fornecedor traz o casal | Alta. O aceite tem peso de contrato |
| Posso levar mais um? | Pedido de convidado extra entra em fila, com o custo só para o casal | Um terceiro diz o "não". Parecido: [Festeggiare](https://intercom.help/festeggiare/pt-BR/articles/8754520-acompanhantes-convidado-confirmou-com-o-nome-errado) | Resolve uma briga comum | Média. Usa dados de quem não autorizou |
| Teto secreto dos padrinhos | Cada padrinho diz em segredo quanto pode gastar; o casal só vê se cabe para todos | Parecido: [Ring Leader](https://apps.apple.com/app/id6477778611) | Apresenta a marca a quem casa depois | Média. Grupo pequeno quebra o segredo |
| Por que você | Uma frase do casal sobre cada pessoa abre o convite dela | A mesma frase ajuda a decidir a lista. Parecido: [Sorry Not Invited](https://sorrynotinvited.onrender.com/for-planners) | Convite que se mostra | Média. Não exigir 150 frases |

## O que noivos e convidados reclamam
As páginas foram lidas por ferramenta que resume. Conferir o número na página antes de usar em propaganda.
- 72,4% passam do orçamento e 47% têm ajuda da família: [Serasa, 2024](https://www.serasa.com.br/imprensa/serasa-oferece-orientacoes-financeira-antes-do-sim/)
- 65% passam do orçamento e 37% contam com presentes para pagar: [Casamentos.com.br](https://www.casamentos.com.br/artigos/como-sobreviver-organizacao-casamento-tradicoes-curiosidades-informe-setor-nupcial-brasil--c11071)
- Pagou buffet para 180 e foram 141: [relato de uma noiva](https://www.casamentos.com.br/cronicas-casamento/marcio-angelica--rw77578)
- Dinheiro dos presentes preso em site que fechou: [caso Casare](https://www.acessa.com/economia/2023/09/amp/174034-clientes-reclamam-que-site-de-casamento-nao-devolve-dinheiro.html)
- Fornecedor que sumiu com R$ 22.400: [Itatiaia](https://www.itatiaia.com.br/brasil/sudeste/mg/casal-denuncia-cerimonialista-de-bh-por-golpe-e-sofre-prejuizo-de-r-40-mil/)
- Chave Pix trocada no contrato: [Belém](https://dol.com.br/noticias/para/929904/casal-perde-r-100-mil-em-golpe-e-nao-recebe-festa-de-casamento-em-belem?d=1), [Blumenau](https://www.nsctotal.com.br/?p=6888960)
- Ser madrinha pode custar de R$ 3.500 a R$ 6.000: [Itatiaia](https://www.itatiaia.com.br/trends/ser-madrinha-de-casamento-no-brasil-virou-luxo-saiba-quanto-custa-em-2025)
- 31% dos convidados recentes, nos EUA, fizeram dívida para ir: [LendingTree](https://www.lendingtree.com/credit-cards/study/expensive-weddings/)

**Onde discordo do plano:** a taxa de 3,49% no Pix, proposta para o plano Grátis, fica acima dos [3% do Festeggiare](https://intercom.help/festeggiare/pt-BR/articles/8755004-como-funciona-taxas-e-forma-de-pagamento). Simulador de convidados e ajuda da família prometida x recebida também [já existem em app](https://apps.apple.com/app/id6743239953), então não servem de diferencial sozinhos.

## Nomes
Os endereços .com.br foram consultados no registro e parecem livres. **Não verifiquei INPI, redes sociais, CNPJ nem lojas de aplicativos.** Nada foi registrado.

| Nome | Risco | Observação |
|---|---|---|
| **Já Cabe** (recomendado, em uso provisório) | baixo | É a ideia do produto em duas palavras |
| Mais um Lugar | baixo | Segunda opção |
| Cabem Dois | baixo | Pode sugerir festa só para dois |
| Soma Mesa | baixo | Precisa de explicação |
| Lugar na Mesa | médio | Expressão comum |
| Puxe a Cadeira | médio | puxacadeira.com.br já tem dono |
| Festa que Cabe | médio | Descritivo, proteção mais fraca |
| Já Temos | médio | Difícil de achar no buscador |
| Já Tem Festa | médio | Parece casa de festas |
| Festa Quitada | médio | Fala mais de dívida que de festa |

Para trocar o nome, são dois arquivos: `web/src/lib/marca.js` (site, painel e logo) e a seção `Marca` de `src/Plataforma.Web/appsettings.json` (e-mails). Um teste avisa se ficarem diferentes.

## Os 3 estilos
Lado a lado em `marca/index.html`. Os três estão guardados e funcionam no sistema: mude `Marca:Estilo` para `a`, `b` ou `c`.

Atualização de 27/12: os três foram recusados pelo dono e não funcionam mais no sistema. A pasta `marca/` é só arquivo; apagar depende dele.
- **A, Cartaz de rua:** azul, amarelo e tomate. O mais alto e popular; nome longo aperta a capa.
- **B, Caderneta:** verde-garrafa, cara de livro de contas. O mais claro para dinheiro; o menos festivo.
- **C, Mesa posta (recomendado):** as mesas vistas de cima se enchem. É o único em que a ideia principal é o próprio desenho. Uma crítica independente também escolheu este. Ponto fraco: berinjela com laranja lembra banco digital.

## O que foi construído
| Parte | Situação |
|---|---|
| Cadastro, login, nova senha, convite para o parceiro | Funciona. E-mails saem em arquivo, nenhum foi enviado |
| Separação entre casais | Funciona e testada mudando o endereço da página |
| Meta, data, valores guardados, orçamento e parcelas | Funciona |
| Podemos fechar? | Funciona no próprio celular, sem esperar o servidor |
| Se fosse hoje | Funciona |
| Foto do evento | Funciona, guardada numa pasta local |
| Convidado confirma e dá presente | **Demonstração**, com pagamento simulado |
| Docker e Render | Escritos, **nunca executados** (atualização de 28/12/2026: no ar para teste, no plano grátis) |

**Regras do dinheiro:** valores em decimal exato; o valor por mês arredonda para cima; a soma das parcelas é sempre igual ao contrato; dinheiro com data futura não conta.

### Como abrir
```powershell
.\abrir.ps1
```
Endereço: http://localhost:5180. Login de teste em `.local/login-de-teste.txt`. Testes: `.\testar.ps1`.

### Configurações secretas (só os nomes)
`Brevo:ApiKey`, `Email:Remetente`, `Cloudinary:Nuvem`, `Cloudinary:Chave`, `Cloudinary:Segredo`, `ConnectionStrings:Banco`. Em produção, também `EnderecoPublico`. Para ligar os serviços: `Email:Provedor` = `brevo` e `Fotos:Provedor` = `cloudinary`.

Para guardar as chaves, crie-as numa conta só deste projeto e rode o comando abaixo. Ele pergunta uma por uma, sem mostrar o valor:
```powershell
.\chaves.ps1
```
Depois, para ligar cada serviço sem mexer no código:
```powershell
dotnet user-secrets set "Fotos:Provedor" "cloudinary" --project src/Plataforma.Web
```
```powershell
dotnet user-secrets set "Email:Provedor" "brevo" --project src/Plataforma.Web
```
Para voltar ao simulado, use `pasta` e `arquivo`. **Com o Brevo ligado, os e-mails saem de verdade.**

### Pacotes instalados
| Pacote | Por quê | Licença |
|---|---|---|
| ASP.NET Core Identity, Data Protection, WebAssembly, Mvc.Testing; EF Core | Login, chaves, simulador, testes e banco | MIT |
| Npgsql | Conversar com o PostgreSQL | PostgreSQL (livre) |
| xunit | Testes | Apache 2.0 |
| Microsoft.NET.Test.Sdk, Tailwind | Rodar testes; visual | MIT |
| Letras Archivo, Besley, Commissioner e Gabarito | Os 3 estilos | OFL 1.1 |

Todas permitem uso comercial.

### Custos e limites de fotos e e-mails
- **Cloudinary:** grátis com 25 créditos por mês. 1 crédito = 1 GB guardado, ou 1 GB entregue, ou 1.000 transformações. O primeiro plano pago custa US$ 99 por mês. [Fonte](https://cloudinary.com/pricing). É um salto grande: reavaliar antes de crescer.
- **Brevo:** a página de preços não abriu para leitura. **Limite e preço não confirmados**; conferir em [brevo.com/pricing](https://www.brevo.com/pricing/).

## Pendências antes de publicar
- [ ] Chaves próprias, separadas das do Amorlize (as locais dele estavam vazias; nada foi usado)
- [ ] Confirmar o e-mail no cadastro
- [ ] Testar foto privada e remoção da localização com uma conta real do Cloudinary
- [ ] Conferir no Render se o limite de tentativas enxerga cada visitante, e não o intermediário (28/12/2026: o limite de 20 por minuto vale e não se escapa dele forjando o endereço; falta provar com um celular em outra rede)
- [ ] Validade do convite e como remover alguém do evento
- [ ] Criptografar as chaves de sessão guardadas no banco (`ProtectKeysWithCertificate`). A chave Pix e o nome de quem recebe usam o mesmo segredo: hoje, quem copiar o banco inteiro consegue abri-los
- [ ] Fixar as versões exatas dos pacotes
- [ ] Termos de uso, privacidade e exclusão de dados
- [ ] Transformar as letras dos logos em desenho

### Lições do Amorlize sobre fotos e e-mails
Informadas pelo chat que cuida dele; não conferi por conta própria.
- **Conta separada, não só pasta separada:** a mesma chave do Cloudinary apaga qualquer pasta. No Brevo, a cota dividida poderia parar os e-mails do Amorlize.
- Não usar o domínio nem o remetente do Amorlize. Remetente próprio, com SPF, DKIM e DMARC.
- Foto apagada pode continuar abrindo por um tempo pelo endereço antigo: não prometer exclusão imediata.
- [ ] Limite de tempo curto nas chamadas ao Cloudinary e ao Brevo
- [ ] Aviso quando o envio de e-mails falhar

## Decisões que tomei por você (todas fáceis de desfazer)
- Nome provisório "Já Cabe" e estilo C.
- Em "Se fosse hoje", contratos assinados vêm antes da ordem escolhida, e a conta para no primeiro item que não couber.
- Banco local próprio na porta 5434, sem tocar no PostgreSQL do Windows.
- Festa grande mostra só 12 mesas no desenho.

## Ideias descartadas ou guardadas
Nenhuma é ruim por definição; ficaram fora das 10 por serem repetidas, distantes do dinheiro ou difíceis cedo demais. As quatro primeiras chegaram à final e são as primeiras a voltar.

- **Plano herdado:** Depois da festa, o casal pode passar o próprio plano a uma pessoa escolhida que vai casar.
- **Alguém tem?:** Cada linha do orçamento pode virar um pedido de empréstimo ou de mão amiga: caixa de som, 20 vasos, carro para a noiva, alguém que saiba fazer bem-casado.
- **Qualquer valor fecha alguma coisa:** O convidado digita quanto quer dar, por exemplo R$ 35.
- **A gravata que encolhe:** Em vez de alguém passar de mesa em mesa, um QR Code no telão mostra a gravata do noivo desenhada.
- **Número às cegas:** Cada um responde sozinho, no próprio celular: quanto aceita gastar no total, quanto consegue guardar por mês e se tem dívida que o outro não conhece.
- **Presente no dia do meu pagamento:** O convidado escolhe quanto quer dar e em quantas vezes, no dia em que recebe: por exemplo, 3 vezes de R$ 40, sempre no dia 7.
- **O 'não' que vira presente:** Na confirmação, 'não vou conseguir' tem o mesmo tamanho e carinho do 'sim', sem pedir motivo.
- **Convite só com cadeira paga:** A lista é dividida em ondas.
- **Vizinhos de data:** O casal gera um link e pede ao salão ou à decoradora que o encaminhe a quem casa no mesmo lugar na véspera ou no dia seguinte.
- **Orçamento ao contrário:** O casal não pergunta 'quanto custa?'.
- **Teste dos centavos:** Antes da primeira parcela grande, e sempre que a chave mudar, o casal faz um Pix de um valor sorteado pelo app, como R$ 0,37, e anota o nome do titular que o banco mostra.
- **Palpite com etiqueta:** Parentes recebem um link para sugerir: 'mais 10 convidados', 'mesa de doces finos'.
- **Teto secreto dos padrinhos:** Antes de definir traje, chá e despedida, cada padrinho e madrinha informa em segredo quanto consegue gastar com tudo.
- **Botão 'a vida aconteceu':** Perdeu o emprego, bateu o carro, alguém adoeceu: um botão congela metas e lembretes, tira do cálculo a renda perdida e ordena os contratos pelo que é urgente, com multa e prazo já registrados.
- **O 'sim' que a lei não cobra:** O Código Civil (art.
- **Olha o que você fez:** Cada presente, empréstimo ou tarefa fica ligado a um pedaço real da festa.
- **A conta da turma:** Antes de fechar data e local, o casal informa de que cidade vem cada grupo de convidados.
- **Convite para o cafezinho:** Um segundo tipo de convite, com o mesmo carinho e a mesma beleza: 'a festa é pequena, mas queremos você na nossa casa'.
- **Eu tenho, eu empresto:** O casal marca no orçamento o que pode ser emprestado em vez de alugado: caixa de som, toalhas, vasos, carro para a noiva, terno, freezer.
- **Envelope igual para todos:** Todo convidado deixa um envelope, com ou sem dinheiro: recado, foto, áudio, receita de família ou Pix.
- **O Pix da tia:** Muita gente vai ignorar o site e mandar Pix direto ao casal.
- **Esse serve?:** O padrinho fotografa a roupa que já tem no armário.
- **A porta-voz da família:** Toda família tem uma tia que sabe quem vai.
- **Quem da lista faz:** Ao confirmar presença, o convidado pode marcar 'trabalho com isso e gostaria de ser chamado': doces, som, costura, maquiagem, transporte.
- **Adiar sem vergonha:** Se a vida apertar, o casal aciona 'mudar a data'.
- **A marmita do lugar vazio:** Na manhã da festa cada confirmado recebe um toque: 'a caminho' ou 'não vou conseguir'.
- **Festa em camadas:** O casal monta a festa em camadas: a base (cerimônia, comida, som) e extras ordenados por desejo (cabine de fotos, bar de drinques, segunda hora de banda).
- **Casamentos vizinhos:** O sistema cruza os casamentos da mesma cerimonialista e acha pares com datas próximas e o mesmo local, cidade ou fornecedor: um casa na sexta, outro no sábado.
- **Test-drive da parcela:** Antes de assinar um contrato grande, o casal ensaia por 30 ou 60 dias: no dia em que a parcela venceria, transfere aquele valor para a própria poupança e marca 'consegui', 'consegui apertado' ou 'não deu'.
- **Se ninguém responder, fica assim:** Toda pendência vira um cartão com duas ou três opções, preço de cada uma, prazo e uma escolha padrão combinada antes com o casal.
- **Aditivo de bolso:** Quando alguém pede 'só mais um arranjo' no WhatsApp, a cerimonialista digita item, valor e prazo e gera um link.
- **Parcela de duas chaves:** Uma parcela só fica verde com duas confirmações: o casal anexa o comprovante e o fornecedor confirma 'recebi' por link enviado a um contato conferido em fonte independente do contrato (cadastro público do CNPJ, site oficial).
- **Preço de chegada:** Ao fim de cada casamento, o sistema compara o que cada fornecedor orçou com o que foi pago de fato e separa o motivo: mais convidados, hora extra, frete, pedido novo.
- **Botão da saideira:** Antes da festa, cada fornecedor registra por link o preço de cada meia hora extra e até que horas aceita ficar.
- **Contagem assinada a dois:** Na hora combinada, o check-in da portaria e a contagem de pratos do buffet aparecem lado a lado no celular.
- **Fornecedor sumiu:** Para cada serviço, o sistema mantém pronta uma ficha de substituição: horário, endereço, número de pessoas, estilo, fotos de referência, repertório e verba que ainda resta.
- **Passa para a próxima noiva:** Um acervo que circula entre os casamentos da mesma cerimonialista: vestidos de madrinha, plaquinhas, castiçais, porta-guardanapos.
- **Feito pelas nossas mãos:** A tia que faz doces e o primo que toca violão entram no plano como fornecedores de carinho.
- **Contraproposta que cabe no salário:** O sistema pega o contrato proposto (valor, entrada, parcelas) e recalcula um calendário que respeita os dias de pagamento, o 13º e as outras parcelas, mantendo o total e deixando uma parte para depois da entrega.
- **Casamento quitado:** Nos dias finais, cada fornecedor recebe um link para declarar 'nada mais a receber', informar o saldo ou apontar uma cobrança extra.
- **Cem fichas, sem espiar:** Antes da primeira reunião, cada noivo distribui em segredo 100 fichas entre comida, música, fotos, roupa, lua de mel e outros, e marca uma coisa de que abriria mão.
- **Conselho de quem já casou:** Ao confirmar presença, o convidado vê uma pergunta opcional: 'Você já casou? O que não pagaria de novo e o que valeu cada centavo?'.
- **Meu ano de festas:** Página privada do convidado que junta todos os casamentos do ano, inclusive os feitos em outras plataformas (ele digita data e cidade).
- **Duas respostas:** Antes do noivado ou do primeiro contrato, cada um responde sozinho a 8 perguntas: quanto acha que custa, quantos convidados, quem deveria ajudar, do que não abre mão, se aceitaria parcelar.
- **Radar da data:** Antes de escolher a data, o casal envia um link às 8 ou 10 pessoas indispensáveis.
- **Mãos no lugar de dinheiro:** O casal marca no orçamento o que aceitaria receber como ajuda: 200 docinhos, buscar flores, maquiar duas madrinhas, dirigir para os avós.
- **Guarda-roupa da festa:** Convidados e padrinhos cadastram roupas que emprestam ou alugam entre si: vestido, terno, sapato, tamanho, foto e cidade.
- **Objetos com história:** Cada peça comprada para a festa (arco, vasos, placas, toalhas, porta-alianças) pode ganhar um QR Code com página própria.
- **Montagem dividida:** O casal gera um cartão 'Temos o espaço no sábado; alguém casa ali na sexta ou no domingo?'.
- **Repasse de data:** Quem precisa cancelar ou adiar informa data, espaço, serviços contratados, valor já pago e multa.
- **Festa quitada:** Quando todas as parcelas estão marcadas como pagas, o casal ganha uma arte para o site, o telão ou uma plaquinha: 'Esta festa já está paga.
- **Seu presente virou isto:** Cada presente fica ligado a uma parte da festa.
- **Caderno de retribuição:** O convidado pode guardar em privado os casamentos a que foi e o que ofereceu: presente, ajuda ou viagem.
- **Árvore dos casamentos:** Uma etiqueta com QR Code no buquê leva quem o pegou a uma página do casal: um recado para a próxima pessoa e, se quiserem, o plano herdado.
- **Encontro do dinheiro para cursos de noivos:** Kit gratuito para igrejas, pastores, celebrantes e grupos que preparam casais: um encontro de 40 minutos, com roteiro para quem conduz e um código de sala.
- **De onde veio esta flor:** A cada aporte, o app pede uma linha opcional: 'de onde veio esse dinheiro?' (sexta de pizza em casa, hora extra, bicicleta vendida).
- **A última parcela a quatro mãos:** A última conta do casamento só pode ser marcada como paga com os dois juntos: cada um segura o dedo no próprio celular ao mesmo tempo, por cinco segundos.
- **Votos escritos sem perceber:** Uma vez por mês, ao fechar as contas, cada um responde em segredo a uma pergunta de uma linha: 'o que o outro fez este mês que você não agradeceu?', 'quando você teve certeza?'.
- **O quarto dos fundos:** Uma área do site que os noivos sabem que existe, mas não conseguem abrir.
- **Passaporte do objeto emprestado:** O casal publica o que aceita emprestado: vasos, toalhas, brincos, arco, vestido.
- **A foto que você deu:** As cotas de fotógrafo e banda são divididas em pedaços com retorno: 'uma foto da pista', 'uma música'.
- **Primeiro ano cheio:** Quem quiser pode dar um gesto em vez de dinheiro: 'uma feijoada', 'monto os móveis', 'fico com o cachorro numa viagem'.
- **Acabou de acontecer:** Um padrinho recebe no celular um botão único: gravar o áudio do 'sim', até 60 segundos.
- **Casamento em capítulos:** O casal divide o casamento em capítulos pagáveis: cartório agora, almoço da família em seis meses, festa no ano que vem.
- **Como foi o de vocês?:** O casal envia um link a pais e avós com cinco perguntas para responder por áudio, sem cadastro: 'quem pagou a festa?', 'o que faltou?', 'o que vocês fariam de novo?'.
- **Vinte alianças:** Antes de qualquer orçamento, cada um distribui 20 fichas em segredo entre cenas, não entre itens: 'todo mundo dançando', 'meu pai me levando', 'comida farta', 'só nós dois por dez minutos'.
- **Troca de sonho:** Na confirmação, uma pergunta opcional: 'o que você sabe fazer que quase ninguém sabe?'.
- **A pessoa ao seu lado:** Na confirmação, o convidado pode contar uma história curta que aceita dividir com a mesa.
- **A festa que vocês não viram:** O sistema dá a cada convidado voluntário uma única missão de foto, ligada a um lugar e horário em que os noivos estarão ocupados: a mãe segundos antes da entrada, a cozinha, as crianças debaixo da mesa.
- **A cadeira de quem falta:** Para alguém que já morreu ou não poderá estar, um noivo ou parente abre uma página reservada e convida quem conviveu com a pessoa a gravar uma lembrança.

## Segunda versão: site e sistema separados (26/12/2026)

A primeira versão foi reprovada no visual. Ela está guardada na tag `primeira-versao` do git. As funções e as ideias continuam; a cara mudou por inteiro.

- **Site** (antes do login): `web/`, feito em Astro. **Sistema** (depois do login): `/painel`, em React. Tudo em JavaScript, sem TypeScript.
- **C# e PostgreSQL ficaram** para login, contas e regras de segurança, porque já tinham testes. As páginas compiladas saem do mesmo servidor, então o custo de hospedagem não muda.
- As contas de tela estão em `web/src/lib/contas.js`, em centavos, com testes que repetem os casos do C#.
- **Nome provisório: Valsar.** valsar.com.br aparecia livre em 26/12/2026. Fica em `web/src/lib/marca.js`. Outras opções: Longa Mesa, Dia Claro, Alvorea e Com os Nossos. Falta consultar o INPI e decidir; "Sonho de Valsa" é marca famosa e entra nessa consulta.
- Fotos do Unsplash, com autoria em `web/fotos/CREDITOS.md`. São pessoas de banco de imagens: nunca apresentar como clientes.

| Pacote | Para quê | Licença |
|---|---|---|
| astro 7, @astrojs/react | montar as páginas | MIT |
| react 19 | painel e simuladores | MIT |
| gsap 3.15 | cenas que mudam ao rolar | gratuita, inclusive em produto pago (não é MIT) |
| lenis 1.3 | rolagem suave | MIT |
| Archivo e Bodoni Moda | letras, hospedadas no projeto | OFL |

Tailwind foi descartado: o visual é todo próprio e não precisou dele.

Entrar, criar conta, senha e o link para chamar o par já estão no visual novo. Endereços antigos do sistema levam ao painel.

Regras que nasceram da revisão:

- "Cabe" não é "pago". O painel só diz que algo foi pago quando a parcela está marcada como paga.
- O primeiro valor anotado é o que o casal já tinha. Ele não entra na média do mês, para a previsão não prometer dinheiro que não vem.
- Convite, lista de presença e presentes aparecem no site como "em breve", porque ainda são demonstração. (Atualização: já funcionam, e o "em breve" saiu.)
- O mesmo envio repetido (conexão ruim, dois toques) grava uma vez só.

Falta fazer:

- [x] Convidados, Nosso site e Presentes no visual novo e funcionando de verdade (feito em 26/12/2026, veja a seção seguinte).
- Página de erro no visual novo.
- Privacidade, termos e contato, antes de abrir ao público.
- Aviso quando os dois mudam o mesmo item ao mesmo tempo. Hoje vale a última gravação.
- Teste em iPhone e Android de verdade.
- O Dockerfile já compila o site, mas nunca foi testado em um servidor.

O dono decide: nome, preços, o que entra no grátis, quem paga a taxa do presente e quando publicar.

## Convidados, Nosso site e Presentes (26/12/2026)

O contador de dinheiro saiu do site. No lugar entrou a lista na ordem do casal, com a foto trocando ao lado. As cores agora são quatro e não mudam por cena: lilás, vermelho, quase preto e branco, definidas em `web/src/estilos/base.css`.

O que já funciona:

- **Convidados:** colar a lista (uma linha por convite), ordem de prioridade, resposta de cada pessoa, restrição de comida, link próprio de cada convite e mensagem pronta para o WhatsApp.
- **Jantar ligado à lista:** o preço por pessoa acompanha a lista. Quem não vai sai da conta e o lugar passa para a pessoa seguinte.
- **Nosso site:** endereço próprio em `/c/nome-do-casal`, com prévia ao lado enquanto o casal escreve. Se o endereço mudar, os links já mandados continuam abrindo.
- **Presentes com mês marcado:** o convidado escolhe o presente, as partes e o mês. A promessa não conta como dinheiro guardado. Só entra na conta quando o casal toca em "Chegou", e dá para desfazer.
- Convite de exemplo em `/casamento` e painel de exemplo em `/painel?exemplo`, sem cadastro.

Decisões que tomei e que dá para desfazer:

- Nenhum pagamento passa pelo sistema. O casal escreve como quer receber (por exemplo, a chave Pix), e isso só aparece para quem abre pelo link do convite.
- O convidado responde sem senha: quem tem o link responde por aquele convite.
- Quem ainda não respondeu continua contando no jantar, para o casal não ser pego de surpresa.
- Lembretes não saem sozinhos: o casal toca em "Lembrar" e o WhatsApp abre com o texto pronto.
- Limites: 1.000 convidados, 20 pessoas por convite e 200 presentes.

Dúvidas para o dono:

1. As quatro cores fixas estão como você imaginava?
2. O nome Valsar fica? Antes de decidir, falta consultar o INPI.
3. O presente deve continuar indo direto para o casal ou passar pelo Mercado Pago? Se passar, quem paga a taxa?
4. O que fica no grátis e o que fica no plano de R$ 149?
5. Quando publicar? Antes, faltam chaves próprias de e-mail e fotos, privacidade, termos e um contato.

Ainda falta: mapa de mesas, check-in no dia, mural de recados, álbum da festa, "Esta foto foi você" e página de erro no visual novo.

## Mapa de mesas em 3D (27/12/2026)

Pedido: "de vez apartamento ser as mesas de quem vai sentar em qual lugar, ao a pessoa confirmar o assento lá fica verde". Entra junto com o site e o painel novos, a pedido do dono.

O que o vídeo de referência faz (site de um prédio): passar o mouse no andar abre um cartão, clicar aproxima a câmera, o apartamento vira uma maquete que gira, e clicar em um cômodo entra nele.

Como ficaria aqui:
- Maquete do salão, com mesas, cadeiras, pista, palco e bolo. Passar em uma mesa mostra quem está nela; clicar aproxima.
- Cadeira livre fica clara, reservada pelo casal fica dourada, e confirmada pelo convidado fica verde, também com uma pessoa sentada (para quem não distingue cores).
- **As velas acendem com o dinheiro:** a mesa ganha luz quando o que o casal guardou já paga aqueles lugares. Junta o mapa com a ideia principal do produto.
- "Ver daqui": a câmera senta na cadeira e mostra como a festa aparece dali.
- O casal escolhe a regra: ele marca os lugares ou cada convidado escolhe pelo próprio convite. O nome de quem já sentou só aparece aos outros se o casal quiser.
- Quem avisa que não vai libera a cadeira na hora. Duas pessoas nunca ficam no mesmo lugar: quem garante é o banco de dados.
- "Montar para nós" cria as mesas em volta da pista, e "Sentar todo mundo" preenche mantendo cada convite junto.
- Lista por mesa para imprimir, com as restrições de comida, para o cerimonial e o buffet.
- No dia: uma página para o convidado achar a própria mesa pelo celular.
- O 3D só carrega quando a pessoa abre o mapa, e existe uma versão em lista para celular fraco e leitor de tela.
- Onde entra: dentro de Convidados no painel, e depois da resposta de presença no convite.

## Sim e Ponto: identidade, site, painel e mesas (27/12/2026)

Pedidos do dono nesta etapa: tirar toda parte travada na rolagem, dar uma identidade ao produto (nome, logo e estilo), um painel com menos coisa e menos números, mais atenção ao dinheiro guardado, e o mapa de mesas junto.

**Identidade**
- Nome: **Sim e Ponto**. Frase: "Casem sem dever nada a ninguém." O logo é "sim e" com um ponto dourado. Os domínios pareciam livres em 27/12/2026; o INPI ainda não foi consultado e nada foi registrado.
- O ponto é o motivo de tudo: o círculo que enche com o dinheiro, as fotos redondas, a situação de cada item e o fim dos títulos.
- Cores fixas: ouro, bordô, branco e quase preto. Verde só para quem confirmou. Uma letra só, a Gabarito.
- O convite do casal continua com o próprio visual, como o dono pediu.
- Saíram do servidor todas as telas da primeira versão e a demonstração antiga. Continuam no histórico do git.

**Site**: sem nenhuma parte presa na rolagem. O visitante mexe na conta, senta em uma cadeira da maquete, testa um contrato e vê o convite no celular.

**Painel**: cinco lugares no menu (Início, Dinheiro, Festa, Convidados, Convite). O Início mostra quanto juntaram, quanto guardaram no mês, quanto rende, quanto terão no dia e uma única coisa para resolver.

**Dinheiro guardado**
- Combinado por mês, onde o dinheiro está e como rende: percentual do CDI, poupança ou parado.
- As taxas vêm do Banco Central. O rendimento aparece sempre como estimativa, já com o desconto do imposto. Sem a taxa, o painel não mostra número.
- "Conferir o saldo": o casal digita o que aparece no banco e diz se a diferença rendeu ou foi depósito esquecido.
- Gráfico do que já juntaram, com o caminho até o dia da festa e a meta.

**Mesas**: feito como descrito na seção anterior, com maquete 3D, versão em lista, troca de lugar tocando em duas pessoas, "Sentar todo mundo", arrumar as mesas, velas que acendem com o dinheiro e lista para imprimir. O convite mostra ou deixa escolher a cadeira, e no dia serve para achar a mesa.

**Pacotes novos**: three (MIT), para a maquete; só é baixado quando ela chega perto da tela. Fonte Gabarito (OFL-1.1). **Retirados**: gsap, lenis, Tailwind e Blazor, que ficaram sem uso.

**Ideias novas que ficam para depois**
- Mandar para o convidado a foto da vista da cadeira dele.
- Presente que acende a vela de uma mesa inteira ("a mesa da Vó").
- Check-in no dia: a cadeira pisca quando a pessoa chega, e o buffet vê quantos já sentaram.
- Fornecedor recebe um link só de leitura com mesas e restrições.

Dúvidas para o dono, além das anteriores (as de cor e do nome Valsar ficaram resolvidas por esta etapa):
1. O nome Sim e Ponto fica? Antes de usar, falta consultar o INPI.
2. O mapa de mesas entra no grátis ou no Completo? Hoje o site diz Completo, mas nada é bloqueado no sistema. (Atualização de 27/12: o site só diz que vai haver mais de um plano, sem dizer o que entra em cada um; a pergunta continua aberta.)

**Decisões tomadas durante a revisão (27/12/2026)**
- A taxa por presente **saiu do site**. Hoje a plataforma não recebe presente nenhum: ele vai direto do convidado para o casal. As contas de taxa das seções anteriores continuam valendo como estudo, para quando a plataforma receber o dinheiro.
- Entrou a página `/privacidade`, que só descreve o que o sistema faz hoje. Faltam termos de uso, contato e o botão de apagar a conta, e o texto precisa da aprovação do dono antes de publicar.
- O painel de exemplo funciona inteiro no navegador do visitante: dá para guardar dinheiro, pôr itens e sentar gente sem conta, e nada é gravado.
- Marcar uma parcela como paga mostra "Desfazer" por alguns segundos.
- "Conferir o saldo" pergunta quais parcelas foram pagas quando há menos dinheiro no banco do que o esperado, para não descontar a mesma parcela duas vezes.
- Contrato assinado trava o preço do item: mudar a lista de convidados não muda um valor já assinado.

3. (dúvida) Quando a plataforma passar a receber os presentes, haverá taxa? Quem paga, o casal ou o convidado?

### Segunda revisão (27/12/2026)

- O contrato por pessoa pergunta para quantas pessoas ele foi fechado. Quem passa desse número entra na conta pelo preço por pessoa.
- “Dá para a festa inteira” só aparece quando nenhuma parcela vence sem dinheiro e todo item tem preço.
- O que já foi pago fica reservado para o contrato pago, seja qual for a ordem da lista.
- Trocar alguém de cadeira diz quem saiu e oferece Desfazer. Se a outra pessoa do casal mexeu antes, o pedido é recusado e a tela mostra como ficou.

## Melhorias do mapa de mesas (anotadas em 27/12/2026, ainda não construir)

**Pedidos do dono**
- [ ] **Quantas mesas a festa tem:** o casal escolhe. Hoje o sistema calcula sozinho pela lista de convidados.
- [ ] **Quantas pessoas em cada mesa:** um número para todas ao montar, e cada mesa pode ser diferente. Hoje dá para mudar só abrindo mesa por mesa, em "Mudar a mesa".
- [ ] **O bonequinho entra na hora** em que o casal põe a pessoa na cadeira. Hoje ele só aparece depois que o convidado confirma.
- [ ] **Importar e compartilhar bem visíveis.** Hoje "Imprimir a lista das mesas" é um link no fim da página, e colar a lista de convidados fica em outra tela.

**Proposta de como fazer**
- Antes de montar, três perguntas: "Quantas mesas?", "Quantas pessoas em cada?" e "Redondas ou compridas?". A tela mostra a conta: "15 mesas de 8 = 120 lugares para 112 pessoas". A sugestão do sistema continua, como ponto de partida.
- Depois de montado: mudar várias mesas de uma vez e copiar uma mesa. Diminuir avisa quem fica sem cadeira antes de salvar.
- Boneco e cadeira contam coisas diferentes: boneco = o casal já escolheu quem senta ali; cadeira dourada = ainda não confirmou; cadeira verde = confirmou. Para não depender só da cor, quem confirmou também ganha um sinal (por exemplo, o prato servido).
- O nome aparece em cima do boneco ao chegar perto.
- No alto da tela, dois botões: "Trazer convidados" (colar lista, planilha) e "Compartilhar" (imprimir, PDF, imagem do salão, link só de leitura para o buffet e o cerimonial).
- O link do buffet mostra só mesa, nome e restrição de comida, e o casal pode desligar quando quiser. Restrição de comida pode revelar saúde ou religião: tratar com cuidado (LGPD).

**Pronto quando:** um casal com 100 convidados monta o salão com o número de mesas que ele escolheu, traz a lista, senta uma pessoa e vê o boneco na hora, e manda o link ao buffet, sem precisar de explicação, no computador e no celular.

## Correções depois da pesquisa de 27/12/2026

O plano atual de preços, presentes e lançamento fica em um documento separado, só no computador do dono. Nada acima foi apagado; onde houver conflito, vale o que está aqui.

- **Taxa de 3,49% e 2,49% no Pix:** proposta de abandonar. Vários concorrentes novos usam Pix direto com 0%.
- **20% dos casais pagando:** sem fonte. A única referência achada é de cerca de 2%, em aplicativos de assinatura.
- **"72,4% passam do orçamento" (Serasa):** errado. A pesquisa mede quem passou de R$ 40 mil. O número certo para "passou do orçamento" é 65%, do Casamentos.com.br.
- **iCasei, "Pix liberado na hora":** não confirmado. A transferência leva 2 dias úteis após o pedido.
- **Casar.com:** endereço próprio a partir de R$ 39,90, não R$ 59,90.
- **Lejour:** R$ 129,90 e R$ 199,90, uma vez.
- **Asaas:** a página oficial confirma 2,99% + R$ 0,49 no cartão à vista.
- **Projeto no Senado contra preço diferente no Pix e no cartão:** retirado e arquivado em 2024.
- **Mapa de mesas pago:** proposta de deixar o básico no grátis. O texto de planos do site ainda diz o contrário e só muda com o ok do dono. (Atualização de 27/12: esse texto saiu do site.)
- **Presentes:** construídos em 27/12/2026, com foto, comparação de preço e Pix direto na conta do casal. O casal confere no banco e confirma. Troca de chave pede senha, avisa os dois e espera 24 horas.
- **Pacote instalado:** `uqr` 0.1.3, licença MIT, sem dependências. Desenha o código QR do Pix no próprio navegador, sem mandar nada para fora.
- **Nome:** Sim e Ponto recusado pelo dono. Lista nova no plano de negócio.

## Novidades encontradas em 27/12/2026 (só ideias, nada construído)

- **Dinheiro na rua** (esforço pequeno). Um número só mostra quanto vocês já pagaram por coisas que ainda não receberam. Antes de adiantar uma parcela, a tela mostra quanto esse valor sobe e sugere pedir para deixar uma parte para depois da entrega. Cuidado: Pode assustar. Mostrar sem vermelho, sempre com uma ação possível, e nunca sugerir que o fornecedor vai falhar. Falta criar a marca de 'já entregue'. [Fonte](https://www.tjmg.jus.br/portal-tjmg/noticias/espaco-para-festas-e-condenado-a-indenizar-noiva-8ACC815996B2B46A0196D99674FF0752-00.htm)
- **Levem isto para a reunião (com o preço de verdade do salão)** (esforço medio). Um cartão no celular com 5 a 7 perguntas para fazer ao fornecedor: hora extra, convidado a mais, limpeza, louça, taxa para levar buffet de fora. As respostas entram no 'Podemos fechar?' e mostram o preço completo. Cuidado: O manual é de julho de 2019, e a página do Idec não informa o ano. Ter sempre 'não sei ainda'. Não acusar nenhum salão nem dar parecer jurídico. [Fonte](https://www.procon.sp.gov.br/wp-content/uploads/2020/11/ManualdosNoivosELEICOES2020-1.pdf)
- **Criança com a idade certa** (esforço pequeno). Na confirmação, a família marca a faixa de idade de cada criança. O casal copia a regra do buffet e o custo do jantar se corrige sozinho: '4 não pagam, 5 pagam meia'. Cuidado: Dado de criança: guardar só a faixa, nunca a data de nascimento, e apagar depois da festa. Cada buffet tem a sua regra, então nunca presumir desconto. [Fonte](https://www.casamentos.com.br/artigos/criancas-sao-contadas-pelo-buffet--c5351)
- **O cartório pode sair de graça** (esforço pequeno). O sistema lembra o custo do casamento no civil e conta que quem não pode pagar tem como pedir a gratuidade no cartório. Mostra o que perguntar e avisa que a habilitação vale 90 dias. Cuidado: Nunca dizer 'vocês têm direito': dizer 'perguntem no cartório'. Declaração falsa tem consequência. A gratuidade pode não cobrir despesas extras, como postagem. Não perguntar nem guardar a renda. Não usar tabela de preços de blog. [Fonte](https://www.serasa.com.br/blog/casamento-civil-gratuito-como-funciona-e-quem-pode-solicitar/)
- **O salão é de quem?** (esforço pequeno). Antes do sinal do espaço, três perguntas: o imóvel é próprio ou alugado, até quando vai o aluguel, e quem devolve o dinheiro se o lugar fechar ou for vendido. A mensagem para o salão já vem pronta. Cuidado: O salão pode mentir ou se ofender. Mostrar só 'respondido' ou 'sem resposta', nunca 'seguro'. No caso do Rio, a dona do imóvel dá outra versão. Pode nascer como parte do cartão da reunião. Um advogado deve revisar as perguntas. [Fonte](https://diariodorio.com/noivos-denunciam-casa-de-festas-que-fechou-as-portas-em-guaratiba-fazendo-40-casais-perderem-casamento-pesadelo/)
- **Quanto custa esse 'Pix no crédito'?** (esforço pequeno). O casal digita o preço à vista e as parcelas que o banco ofereceu. A tela mostra quantos reais a mais vai pagar e em quantos meses juntaria o mesmo valor sem dívida. Cuidado: Segundo a ideia recebida, o iDinheiro já tem uma calculadora de juros; a diferença é comparar com o dinheiro guardado e a data da festa. A reportagem é de dezembro de 2025. Usar só os números do casal e não indicar banco nem crédito. [Fonte](https://www.opovo.com.br/noticias/economia/2025/12/04/amp/apos-adiamentos-banco-central-desiste-de-regular-pix-parcelado.html)
- **O convite que se ouve** (esforço medio). Os noivos gravam até 30 segundos chamando a pessoa, e o convite mostra letra grande e dois botões enormes: 'vou' e 'não vou'. Mais adiante, a pessoa também poderia responder falando. Cuidado: A fonte prova a dificuldade com internet, não que o áudio aumenta as respostas: testar com idosos de verdade. O áudio não pode tocar sozinho e precisa de texto igual. Voz é dado pessoal: permitir apagar. Quem não usa internet ainda depende da família. [Fonte](https://teletime.com.br/02/07/2026/usuarios-internet-brasil-ultrapassa-90/)
- **Deu problema (com o prazo do Pix)** (esforço medio). Um botão em cada fornecedor junta contrato, pagamentos e comprovantes em um arquivo e mostra os próximos passos. Se houver suspeita de golpe, avisa até que dia dá para pedir a devolução do Pix no banco. Cuidado: O prazo só vale para suspeita de fraude, não para simples desacordo, e a devolução não é garantida. Guardar contratos aumenta a responsabilidade com dados (LGPD). Precisa de advogado. [Fonte](https://agenciabrasil.ebc.com.br/economia/noticia/2026-09/nova-regra-do-pix-amplia-prazo-para-contestar-golpe)
- **Rostos que não podem faltar** (esforço pequeno). Na lista de convidados, o casal marca quem precisa aparecer nas fotos e com quem. O sistema gera uma folha curta para o fotógrafo, com a mesa de cada pessoa. Cuidado: Tem pouca ligação com dinheiro. Manter a lista curta, passar ao fotógrafo só o nome e a mesa, e poder desligar o link. [Fonte](https://www.metropoles.com/sao-paulo/casal-indenizado-foto-avo-album)
- **Sua viagem já é o presente** (esforço pequeno). O casal marca quem vem de longe. Para essa família, a lista de presentes dá lugar a uma frase carinhosa, e quem quiser presentear ainda abre a lista com um toque. Cuidado: Os dados são americanos, de abril de 2024. Os 91% valem só para quem viajou, não para todos, como dizia a ideia original. O casal escolhe família por família, e o texto não pode sugerir falta de dinheiro. [Fonte](https://www.lendingtree.com/credit-cards/study/expensive-weddings/)

## Presentes, segunda rodada, e site menos branco (27/12/2026)

- **Site:** abertura em bordô com o casal na frente das letras e um sol dourado; segunda tela dourada, com seis fotos que acendem conforme o dinheiro. Nada fica preso na rolagem.
- **Valor livre:** mínimo escolhido pelo casal, máximo de R$ 50.000 por presente.
- **Link da loja:** o servidor só visita endereço https da internet aberta, com limite de tempo e tamanho, e se apresenta como robô. Loja que recusa é respeitada.
- **Lembrete:** arquivo de agenda gerado aqui, no dia 6 do mês combinado. Não passa pelo Google nem por ninguém.
- **Soltar presente:** só quem não avisou que pagou, e só pelo casal.

## Sistema por dentro, fornecedores e site (27/12/2026, tarde)

- **"Levem isto para a reunião":** construída, dentro da nova parte Fornecedores. As demais novidades acima continuam só como ideias.
- **Fornecedores:** o sistema indica o tipo a procurar primeiro e onde, nunca uma empresa. Ninguém paga para aparecer.
- **CNPJ:** consulta feita pelo servidor em base pública. Mostra se a empresa está ativa e desde quando; não diz se o serviço é bom.
- **Preço por pessoa com taxa fixa:** a taxa fica separada (campo `Fixo`), para não encolher quando alguém não vai.
- **Resposta de reunião:** se os dois escrevem na mesma pergunta, as duas respostas ficam. Sem conexão, o texto espera no aparelho.
- **Planos:** mais de um, ainda sem definição do dono. O site não promete preço.

## Pagamentos, mesas e site, nova rodada (27/12/2026, noite)

- **Como paga:** cada item guarda por onde se paga, o preço à vista e cada parcela com valor e dia próprios. Juros são a diferença entre o parcelado e o preço à vista.
- **Pago com dinheiro de outro lugar:** conta como pago na festa e não sai do guardado.
- **Os dois mexendo ao mesmo tempo:** se um marca uma parcela enquanto o outro muda o pagamento, o sistema recusa e pede para olhar de novo. Nada se perde calado.
  - Acréscimo: até a revisão de 27/12 isso só valia quando mudava o número de parcelas pagas. Agora a janela manda o pagamento como estava ao abrir, e qualquer diferença é recusada.
- **O que já foi pago não muda com o plano:** mudar as parcelas vale para o que falta. Corrigir ou desfazer um pagamento é um gesto à parte, e a janela mostra em vermelho o que muda.
- **Juros sem o preço à vista:** não ficam anotados, porque não há com o que comparar. A janela avisa antes de salvar e, ao reabrir, a pergunta "Tem juros?" vem sem resposta.
- **Tirar uma pessoa da conta:** só quem criou a conta do casamento tira quem entrou pelo convite, com a senha. Quem criou não pode ser tirado. Regra adotada por segurança; o dono pode mudar.
- **Dois mexendo na aba Convite:** cada um só grava os campos em que mexeu.
- **Taxa por mês:** calculada com o preço à vista, os valores e as datas. Conta a entrada no dia da compra ou, sem entrada, a primeira parcela um mês depois.
- **Mesas:** arrastar funciona com mouse e dedo. Tocar no nome e na mesa continua valendo, para teclado e para quem não consegue arrastar.
- **Voltar uma atualização do banco:** a última (Como paga) foi testada em banco descartável em 27/12, ida e volta, com os dados de antes iguais. Na volta somem só a forma de pagar, o preço à vista e a marca de dinheiro de outro lugar. **Não voltar além dela à mão:** desfazer Guardar ou PixMaisSeguro perde retiradas do guardado ou falha. Nesse caso, restaurar a cópia do banco.
- **Antes de publicar:** confirmar o e-mail no cadastro e deixar corrigi-lo. Hoje, um erro de digitação dá a conta ao dono do outro endereço. **Feito em 27/12/2026:** código de 6 números por e-mail, que vale meia hora. Sem confirmar, a conta não cria casamento nem aceita convite, e o e-mail errado pode ser corrigido na mesma tela.
- **Nome:** "Sim e Ponto" saiu. "Noivos em Dia" está no lugar só até o dono escolher. INPI não consultado, nada registrado. **Escolhido em 28/12/2026: Daqui ao Altar.**
- **Site:** saíram a bola dourada, o cartão de valor da capa e o fundo amarelo da segunda tela.

## Visuais do convite (28/12/2026)

- **Seis visuais:** Cartaz (o de antes), Clássico, Azulejo, Jornal, Cinema e Nosso modelo (entrou no lugar do Bossa, recusado pelo dono). No Nosso modelo, o casal escolhe entre 10 cores prontas ou põe a sua, e o resto do convite sai dela, sempre com leitura garantida. Mudam letra, cor e composição; o conteúdo é o mesmo. O casal escolhe na aba Convite, vendo a prévia mudar, e o convidado recebe o visual escolhido.
- **Nosso modelo é o que o casal personaliza (nome e pedido do dono; só no plano mais completo; bloqueio construído, veja "Planos"):** cor, segunda cor, 4 montagens, 6 letras, 4 recortes de foto, 4 fundos, 3 sinais entre os nomes e 2 formatos de botão. "Mostrar uma ideia pronta" sorteia uma combinação sem trocar as cores do casal, e dá para voltar.
- **Duas pessoas ao mesmo tempo:** a tela manda só a opção mexida e o servidor junta com o que já está gravado. Quem muda o fundo não desfaz a cor que a outra pessoa acabou de escolher.
- **Banco:** coluna nova `Visual` em `Eventos`, um texto de até 200 letras. Vazia, vale o Cartaz.
- **A cara do painel (opcional; só no plano mais completo; bloqueio construído, veja "Planos"):** cada casal pode vestir o painel com as cores do convite dele ou com outras, trocar a letra dos títulos, o fundo e os cantos, e esconder partes do Início. Quem não mexe continua com as cores da casa. Fica em `CaraDoPainel`, no mesmo formato do visual. Verde de pago, vermelho de erro, logo e desenho do salão não mudam. O convidado não vê. O site público continua sempre com as cores da casa.
- **Letras novas, hospedadas no projeto:** EB Garamond, Bricolage Grotesque, Newsreader, Big Shoulders e Jost, todas OFL 1.1.

## Planos (28/12/2026)

Três planos: Grátis, Cerimônia e Festa Completa. O preço fica na configuração do servidor, nunca no código.

| | Grátis | Cerimônia | Festa Completa |
|---|---|---|---|
| Dinheiro, contratos, fornecedores, convidados, presentes por Pix, montar as mesas | Sim | Sim | Sim |
| Visuais do convite | Cartaz, Clássico, Azulejo | Mais Jornal e Cinema | Mais o Nosso modelo |
| Nossa assinatura no fim do convite | Aparece | Não | Não |
| Cara do painel | Não | Não | Sim |
| Convidado acha a mesa e escolhe a cadeira | Não | Não | Sim |
| Até 12 fotos no convite, além da capa | Não | Sim | Sim |
| Mais de uma versão do salão (a que vale e mais 3) | Não | Não | Sim |
| Link do buffet | Não | Não | Sim |
| Plaquinhas, cartões de lugar e lista da entrada | Só a amostra na tela | Só a amostra na tela | Sim |

**Como funciona**
- **Experimentar é livre:** o casal prova qualquer visual e as cores do painel. Só ao salvar o sistema diz de qual plano é. O resto do que foi escrito é salvo do mesmo jeito.
- **Quem recusa é o servidor**, em `Dominio/Planos.cs`. A tela tem a mesma lista em `lib/planos.js`, e um teste confere se as duas batem.
- **Nada é apagado:** se um casal perder o plano, o que ele guardou some do convite e do painel, mas fica no banco e volta inteiro.
- **Chave geral:** `Planos__Ligados`. Desligada, que é o padrão, todos usam tudo e o site continua dizendo que está liberado. Só ligar quando der para comprar.
- **Quem criou o casamento com a chave desligada fica com a Festa Completa.** Regra adotada para ninguém perder o que já usava; o dono pode mudar antes de abrir ao público.
- **Trocar de plano sem pagar** só existe em ambiente de desenvolvimento, com `Planos__Teste`.

**Ordem de construção**
- [x] 1. Guardar o plano de cada casal e bloquear no servidor
- [x] 2. Tela de planos, avisos ao experimentar e site público
- [x] 3. Mais fotos no convite (Cerimônia e Festa Completa)
- [x] 4. Mais de uma versão do salão (Festa Completa)
- [x] 5. Link do buffet que se atualiza sozinho (Festa Completa)
- [x] 6. Plaquinhas e cartões para imprimir (Festa Completa)
- [ ] 7. Cobrança de verdade pelo Mercado Pago, com devolução em 7 dias e subida pagando a diferença. Depende da empresa, dos termos de uso e do ok do dono
  - [x] Ensaio pronto em 29/12/2026, só em ambiente de desenvolvimento: comprar, recusar, cancelar, pagar, subir pela diferença e desistir em 7 dias. Nenhum dinheiro anda e nenhum serviço é chamado
  - [ ] Falta para valer: conta do Mercado Pago, aviso de pagamento validado, devolução pelo serviço, e o que fazer com a compra de quem apaga a conta dentro dos 7 dias
  - [ ] Antes de abrir a venda: dinheiro que chega para uma compra vencida ou cancelada fica anotado e é devolvido, e um segundo pagamento da mesma compra não se confunde com aviso repetido
  - [ ] Antes de abrir a venda: decidir se a subida desconta o que o casal pagou de verdade, e não o preço de hoje (sugestão: o que pagou)
  - [ ] Antes de abrir a venda: a tela conta que o prazo de desistir da primeira compra acaba antes do prazo da subida
- [ ] 8. Fim do plano 90 dias depois da festa

A tela só anuncia o que já funciona: os itens 3 a 6 entram nela quando ficarem prontos. (Entraram em 28/12/2026.)

**Como ficaram os itens 3 a 6**
- **Versões do salão:** a versão começa como cópia da que vale, com todo mundo no lugar. Mexer nela não muda nada para o convidado nem para o buffet. Antes de trocar, a tela diz quem já confirmou e fica sem mesa ou muda de mesa. A que valia não se perde: troca de lugar com a nova.
- **Link do buffet:** só leitura, sem senha, com mesas, nomes e o que cada um não come. Não mostra valores, presentes nem recados. Dá para trocar e desligar, e para sozinho 7 dias depois da festa.
- **Plaquinhas:** são montadas no navegador, com a letra e as cores do convite. Como não passam pelo servidor, o bloqueio do plano aqui é só da tela.
- **A lista simples das mesas para imprimir continua em todos os planos.**
