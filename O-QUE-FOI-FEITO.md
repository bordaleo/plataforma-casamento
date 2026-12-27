# O que foi feito

**Sim e Ponto** (nome provisório, você já pediu para trocar): o casal guarda dinheiro, vê o que ele já paga e confere cada contrato antes de assinar. A frase do site é "Casem sem dever nada a ninguém."

Prints de 27/12/2026. Casal, convidados, fornecedores e valores são inventados.

## Como testar

1. Abra http://localhost:5180. Se não abrir, rode na pasta do projeto:

```powershell
.\abrir.ps1
```

2. Sem conta: use **Abrir um exemplo** na página inicial. O painel inteiro funciona e nada é gravado.
3. Com conta: entre com `marina@exemplo.test` ou `davi@exemplo.test`. A senha está em [.local/login-de-teste.txt](.local/login-de-teste.txt) e vale para as duas.
4. Para começar do zero, crie uma conta com um e-mail inventado. Nenhum e-mail é enviado.

O login só existe neste computador. Pode mexer à vontade.

## Situação de cada parte

| Parte | Situação |
|---|---|
| Site, contas, convite para o par, nova senha | Funciona. Os e-mails ficam em arquivo, nada é enviado |
| Dinheiro guardado, meta, rendimento e contratos | Funciona. O dinheiro continua no banco do casal |
| Podemos fechar? | Funciona |
| Convidados, convite por família e respostas | Funciona. O convidado não cria conta |
| Mapa de mesas em 3D | Funciona, com versão em lista |
| Presentes | Funciona. O convidado escolhe e paga por Pix direto na conta do casal, que confere no banco e confirma. Ainda não testado com dinheiro de verdade |
| Link de uma loja | Funciona nas lojas que deixam. Algumas, como a Amazon, recusam, e o casal preenche à mão |
| Planos pagos e Mercado Pago | Ainda não existem. Está tudo liberado |
| Publicação na internet | Configuração escrita, nunca testada |

## O site

Nada fica preso na rolagem. O visitante mexe na própria conta, senta em uma cadeira do mapa e testa um contrato antes de criar conta.

![Página inicial](prints/01-inicio.jpg)
![Quanto o dinheiro já paga](prints/02-quanto-ja-da.jpg)
![Mapa de mesas no site](prints/03-mesas-no-site.jpg)
![O convite no celular](prints/04-convite-no-site.jpg)

## O sistema

### Início
Quanto já juntaram, quanto guardaram no mês, quanto rende, quanto terão no dia da festa e uma única coisa para resolver.

![Início](prints/05-painel.jpg)

### Dinheiro
- Quem guardou, quanto e quando, com o caminho até a festa em um gráfico.
- Onde o dinheiro está e como rende. As taxas vêm do Banco Central, e o rendimento é sempre estimativa, já sem o imposto.
- **Conferir o saldo:** o casal digita o que aparece no banco e a tela ajuda a explicar a diferença.
- **A pagar:** as parcelas e quanto sobra em cada mês.

![Dinheiro guardado](prints/06-dinheiro.jpg)

### Festa
A lista em ordem de importância. O dinheiro paga de cima para baixo, e as setas mudam a ordem. Em **Podemos fechar?**, o casal põe a proposta do fornecedor antes de assinar e vê o mês mais apertado.

![A lista da festa](prints/07-festa.jpg)
![Podemos fechar?](prints/08-podemos-fechar.jpg)

### Convidados e mesas
- Convite por família, com um link só dela.
- Maquete do salão: dourado é lugar guardado, **verde é quem confirmou**. As velas acendem nas mesas que o dinheiro já paga.
- "Sentar todo mundo" mantém cada família junta. Também dá para sentar um por um, mudar as mesas de lugar e imprimir a lista com as restrições de comida.
- O casal decide se os convidados escolhem a própria cadeira.

![Mapa de mesas](prints/09-mesas.jpg)
![Uma mesa de perto](prints/10-mesa-de-perto.jpg)

### Presentes
- Montar a lista de uma vez, com fotos e a faixa de preço das lojas.
- **Colar o link de um produto:** o sistema busca nome, foto e preço.
- **Valor livre:** um presente em que cada pessoa escolhe quanto dar.
- **Presentes parados:** se o mês combinado passou e ninguém avisou que pagou, o casal pode lembrar ou soltar. Nada é solto sozinho.
- **Ver como o convidado vê:** abre o convite do casal sem gravar nada.

![Lista de presentes](prints/16-presentes.jpg)

### Convite
Continua com o visual que você aprovou. O convidado responde, vê a cadeira dele, dá um presente por Pix e pode pôr um lembrete na agenda se combinou para outro mês.

![Convite](prints/11-convite.jpg)

## No celular

| Site | Início | Mesas | Convite |
|---|---|---|---|
| ![Site](prints/12-inicio-celular.jpg) | ![Painel](prints/13-painel-celular.jpg) | ![Mesas](prints/14-mesas-celular.jpg) | ![Convite](prints/15-convite-celular.jpg) |

## O que ainda está fraco

- O mapa 3D nunca foi testado em um celular simples de verdade, só no computador imitando um. Sem placa de vídeo, a imagem fica lenta; por isso existe a versão em lista.
- O cadastro não confirma se o e-mail é mesmo da pessoa.
- Faltam termos de uso, contato e o botão de apagar a conta.
- Fotos e e-mails reais dependem de chaves próprias do Cloudinary e do Brevo.

As ideias, custos, pendências e dúvidas estão no [PLANO.md](PLANO.md). O resultado dos testes está em [testes-resultado.txt](testes-resultado.txt).
